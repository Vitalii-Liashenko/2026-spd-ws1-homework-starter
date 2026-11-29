import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeRepo, type Repo } from "../../scripts/git-fixture";

// Runs the PreToolUse hook as the harness does: JSON payload on stdin, exit code decides.
const hook = join(__dirname, "block-applied-migration.mjs");

// "Applied" means tracked in git, so every test runs in a temporary git repo.
// The fixture commits 001_create_tasks.sql as the applied migration.
let repo: Repo;

beforeEach(() => {
  repo = makeRepo({ withOriginMain: false });
});

afterEach(() => {
  repo.cleanup();
});

function run(tool: string, filePath: string) {
  const payload = JSON.stringify({ tool_name: tool, tool_input: { file_path: filePath } });
  const result = spawnSync(process.execPath, [hook], {
    input: payload,
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo.dir },
    encoding: "utf8",
  });
  return { code: result.status, stderr: result.stderr };
}

function applied(name: string) {
  // Write under the exact name given and commit it, so git tracks it. The name is kept as given so
  // the test is the same on case-sensitive (Linux) and case-insensitive (NTFS) file systems.
  repo.write(`db/migrations/${name}`, `-- applied ${name}\n`);
  repo.commit(`add ${name}`);
}

describe("block-applied-migration hook", () => {
  it("blocks editing an existing migration", () => {
    applied("001_create_tasks.sql");
    const r = run("Edit", "db/migrations/001_create_tasks.sql");
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("BLOCKED");
  });

  it("blocks an existing migration with an upper-case extension (NTFS case-insensitive)", () => {
    applied("001_create_tasks.SQL");
    const r = run("Write", "db/migrations/001_create_tasks.SQL");
    expect(r.code).toBe(2);
  });

  it("blocks an existing migration with an upper-case directory name", () => {
    applied("001_create_tasks.sql");
    const r = run("MultiEdit", "DB/Migrations/001_create_tasks.sql");
    expect(r.code).toBe(2);
  });

  it("allows creating a new, next-numbered migration", () => {
    applied("001_create_tasks.sql");
    const r = run("Write", "db/migrations/003_new_thing.sql");
    expect(r.code).toBe(0);
  });

  it("allows editing a migration the agent created and has not committed", () => {
    repo.write("db/migrations/003_new_thing.sql", "-- draft\n");
    const r = run("Edit", "db/migrations/003_new_thing.sql");
    expect(r.code).toBe(0);
  });

  it("allows files outside db/migrations", () => {
    const r = run("Edit", "lib/tasks.ts");
    expect(r.code).toBe(0);
  });

  it("allows non-.sql files in db/migrations", () => {
    applied("README.md");
    const r = run("Edit", "db/migrations/README.md");
    expect(r.code).toBe(0);
  });

  it("ignores tools other than Edit, Write and MultiEdit", () => {
    applied("001_create_tasks.sql");
    const r = run("Read", "db/migrations/001_create_tasks.sql");
    expect(r.code).toBe(0);
  });
});

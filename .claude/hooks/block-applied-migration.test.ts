import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeRepo, type Repo } from "../../scripts/git-fixture";

// Runs the PreToolUse hook as the harness does: JSON payload on stdin, exit code decides.
const hook = join(__dirname, "block-applied-migration.mjs");

// "Applied" means present in the merge-base of origin/main and HEAD (same as CI), so every test runs
// in a temporary git repo. The fixture commits 001_create_tasks.sql and points origin/main at it.
let repo: Repo;

beforeEach(() => {
  repo = makeRepo();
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
  // Write under the exact name given, commit it and move origin/main to it, so it is in the merge-base.
  // The name is kept as given so the test is the same on case-sensitive (Linux) and case-insensitive
  // (NTFS) file systems.
  repo.write(`db/migrations/${name}`, `-- applied ${name}\n`);
  repo.commit(`add ${name}`);
  repo.git("update-ref", "refs/remotes/origin/main", "HEAD");
}

describe("block-applied-migration hook", () => {
  it("blocks editing a migration that is in origin/main", () => {
    const r = run("Edit", "db/migrations/001_create_tasks.sql");
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("BLOCKED");
  });

  it("blocks an applied migration with an upper-case extension (NTFS case-insensitive)", () => {
    applied("002_add_thing.SQL");
    const r = run("Write", "db/migrations/002_add_thing.SQL");
    expect(r.code).toBe(2);
  });

  it("blocks an applied migration with an upper-case directory name", () => {
    const r = run("MultiEdit", "DB/Migrations/001_create_tasks.sql");
    expect(r.code).toBe(2);
  });

  it("allows creating a new, next-numbered migration", () => {
    const r = run("Write", "db/migrations/003_new_thing.sql");
    expect(r.code).toBe(0);
  });

  it("allows editing an untracked new migration", () => {
    repo.write("db/migrations/003_new_thing.sql", "-- draft\n");
    const r = run("Edit", "db/migrations/003_new_thing.sql");
    expect(r.code).toBe(0);
  });

  it("allows editing a staged new migration", () => {
    repo.write("db/migrations/003_new_thing.sql", "-- draft\n");
    repo.git("add", "db/migrations/003_new_thing.sql");
    const r = run("Edit", "db/migrations/003_new_thing.sql");
    expect(r.code).toBe(0);
  });

  it("allows editing a new migration committed on the branch after origin/main", () => {
    repo.write("db/migrations/003_new_thing.sql", "-- draft\n");
    repo.commit("add 003 on the branch");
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
    const r = run("Read", "db/migrations/001_create_tasks.sql");
    expect(r.code).toBe(0);
  });
});

describe("block-applied-migration hook without origin/main (fallback: tracked in git)", () => {
  beforeEach(() => {
    repo.cleanup();
    repo = makeRepo({ withOriginMain: false });
  });

  it("blocks a tracked migration", () => {
    expect(run("Edit", "db/migrations/001_create_tasks.sql").code).toBe(2);
  });

  it("allows an untracked new migration", () => {
    repo.write("db/migrations/003_new_thing.sql", "-- draft\n");
    expect(run("Edit", "db/migrations/003_new_thing.sql").code).toBe(0);
  });
});

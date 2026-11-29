import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// Runs the PreToolUse hook as the harness does: JSON payload on stdin, exit code decides.
const hook = join(__dirname, "block-applied-migration.mjs");

let projectDir: string;

beforeEach(() => {
  projectDir = mkdtempSync(join(tmpdir(), "migration-hook-"));
  mkdirSync(join(projectDir, "db", "migrations"), { recursive: true });
});

afterEach(() => {
  rmSync(projectDir, { recursive: true, force: true });
});

function run(tool: string, filePath: string) {
  const payload = JSON.stringify({ tool_name: tool, tool_input: { file_path: filePath } });
  const result = spawnSync(process.execPath, [hook], {
    input: payload,
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir },
    encoding: "utf8",
  });
  return { code: result.status, stderr: result.stderr };
}

function applied(name: string) {
  // Create the file under the exact name given, so the test is the same on case-sensitive
  // file systems (Linux) and case-insensitive ones (NTFS): the file exists in both.
  writeFileSync(join(projectDir, "db", "migrations", name), "-- applied\n");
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

import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { makeRepo, type Repo } from "../../scripts/git-fixture";

// Runs the PostToolUse hook as the harness does: JSON payload on stdin, exit code decides.
const hook = join(__dirname, "check-migrations-after-bash.mjs");

let repo: Repo | undefined;
afterEach(() => {
  repo?.cleanup();
  repo = undefined;
});

function run(toolName: string) {
  const payload = JSON.stringify({ tool_name: toolName, tool_input: { command: "echo x > db/migrations/001_create_tasks.sql" } });
  const result = spawnSync(process.execPath, [hook], {
    input: payload,
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo!.dir },
    encoding: "utf8",
  });
  return { code: result.status, stderr: result.stderr };
}

describe("check-migrations-after-bash hook", () => {
  it("allows Bash when no applied migration changed", () => {
    repo = makeRepo();
    expect(run("Bash").code).toBe(0);
  });

  it("blocks (exit 2) a Bash write that changed an applied migration", () => {
    repo = makeRepo();
    repo.write("db/migrations/001_create_tasks.sql", "-- changed by echo >\n");
    const r = run("Bash");
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("BLOCKED");
    expect(r.stderr).toContain("001_create_tasks.sql");
  });

  it("warns and does not block when origin/main is not fetched", () => {
    repo = makeRepo({ withOriginMain: false });
    repo.write("db/migrations/001_create_tasks.sql", "-- changed\n");
    const r = run("Bash");
    expect(r.code).toBe(0);
    expect(r.stderr).toContain("warning");
  });

  it("ignores tools other than Bash", () => {
    repo = makeRepo();
    repo.write("db/migrations/001_create_tasks.sql", "-- changed\n");
    expect(run("Edit").code).toBe(0);
  });
});

#!/usr/bin/env node
// owner: @vitalii-liashenko · why: a Bash write (echo >, tee, cp) to an applied migration is not seen by the PreToolUse hook; this reports it right after the command · review-by: 2027-02-23
//
// PostToolUse hook for Bash. Runs scripts/check-migrations.mjs. If an applied migration changed,
// exit 2 shows the message to the agent so it can restore the file. It cannot undo the change;
// CI (.github/workflows/migrations-guard.yml) is the enforcement.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0); // not a tool payload we can read: do not block
}
if (input.tool_name !== "Bash") process.exit(0);

const here = dirname(fileURLToPath(import.meta.url));
const checker = join(here, "..", "..", "scripts", "check-migrations.mjs");
const result = spawnSync(process.execPath, [checker], {
  cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
  encoding: "utf8",
});

if (result.status === 0) process.exit(0);
if (result.status === 1) {
  process.stderr.write(result.stderr);
  process.exit(2);
}
// Exit 3 (base not fetched) or a crash: warn, do not block the agent on a tooling problem.
process.stderr.write(`warning: migration check skipped: ${(result.stderr || "").trim()}\n`);
process.exit(0);

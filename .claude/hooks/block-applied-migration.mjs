#!/usr/bin/env node
// owner: @vitalii-liashenko · why: editing an applied migration silently diverges from databases that already ran it (lib/db.ts skips files by name) · review-by: 2027-02-23
//
// PreToolUse hook. Blocks Edit/Write/MultiEdit on an applied migration.
// "Applied" is decided the same way as CI (scripts/check-migrations.mjs): the file exists in the
// merge-base of origin/main and HEAD. A new migration added on this branch (untracked, staged or
// committed after origin/main) is not applied yet, so it may be edited.
// Exit 2 blocks the tool call and shows stderr to the agent.
// Every decision is appended to .claude/hooks/block-applied-migration.log (git-ignored).

import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const logFile = join(root, ".claude", "hooks", "block-applied-migration.log");

function log(line) {
  try {
    mkdirSync(dirname(logFile), { recursive: true });
    appendFileSync(logFile, `${new Date().toISOString()} ${line}\n`);
  } catch {
    // logging must never change the decision
  }
}

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0); // not a tool payload we can read: do not block
}

const tool = input.tool_name ?? "";
if (!["Edit", "Write", "MultiEdit"].includes(tool)) process.exit(0);

const rawPath = input.tool_input?.file_path;
if (!rawPath) process.exit(0);

const abs = isAbsolute(rawPath) ? rawPath : resolve(root, rawPath);
const rel = relative(root, abs).split(/[\\/]/).join("/");
// Windows (NTFS) is case-insensitive: 001_create_tasks.SQL is the same file as .sql.
// Compare in lower case so the match cannot be bypassed by changing the case.
const relLower = rel.toLowerCase();
if (!/^db\/migrations\/[^/]+\.sql$/.test(relLower)) process.exit(0);

function git(args) {
  return spawnSync("git", args, { cwd: root, encoding: "utf8" });
}

// Primary: the file is in the merge-base of origin/main and HEAD (same rule as CI).
// Returns null when the base is not available, so a fallback is used.
function appliedInBase() {
  const mb = git(["merge-base", "origin/main", "HEAD"]);
  if (mb.status !== 0) return null;
  const ls = git(["ls-tree", "-z", "--name-only", mb.stdout.trim(), "--", "db/migrations/"]);
  if (ls.status !== 0) return null;
  return ls.stdout.split("\0").some((p) => p.toLowerCase() === relLower);
}

// Fallback 1 (no origin/main): tracked in git counts as applied.
function trackedInGit() {
  const ls = git(["ls-files", "-z", "--", "db/migrations"]);
  if (ls.status !== 0) return null;
  return ls.stdout.split("\0").some((p) => p.toLowerCase() === relLower);
}

let applied = appliedInBase();
let source = "merge-base";
if (applied === null) {
  applied = trackedInGit();
  source = "ls-files";
}
if (applied === null) {
  // Fallback 2 (no git): an existing file is treated as applied.
  applied = existsSync(abs);
  source = "file-exists";
}

if (!applied) {
  log(`ALLOW ${tool} new migration ${rel} (${source})`);
  process.exit(0);
}

log(`BLOCK ${tool} applied migration ${rel} (${source})`);
process.stderr.write(
  `BLOCKED: ${rel} is an applied migration. Never edit or rename it. ` +
    `Add a new, next-numbered file in db/migrations/ instead (see .claude/rules/migrations.md).\n`,
);
process.exit(2);

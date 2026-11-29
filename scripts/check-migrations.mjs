#!/usr/bin/env node
// owner: @vitalii-liashenko · why: an applied migration must never change, and a Bash write bypasses the Edit hook; CI and the PostToolUse hook both run this check · review-by: 2027-02-23
//
// Usage: node scripts/check-migrations.mjs [base-ref]   (default base-ref: origin/main)
// Compares the working tree with the merge-base of base-ref and HEAD, for db/migrations/ only.
// Any change other than adding a file (A) fails: edit (M), delete (D), rename (R). Committed and
// uncommitted tracked changes both count. Exit 0 = ok, 1 = applied migration changed, 3 = base not found.

import { execFileSync } from "node:child_process";

const base = process.argv[2] ?? "origin/main";

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

let mergeBase;
try {
  mergeBase = git(["merge-base", base, "HEAD"]);
} catch {
  process.stderr.write(`check-migrations: cannot find a merge-base of ${base} and HEAD. Fetch the base branch first.\n`);
  process.exit(3);
}

// --no-renames: a rename shows as D + A, so the deleted (applied) name is reported.
const changes = git(["diff", "--no-renames", "--name-status", mergeBase, "--", "db/migrations"])
  .split("\n")
  .filter(Boolean);
const violations = changes.filter((line) => !line.startsWith("A\t"));

if (violations.length === 0) process.exit(0);

process.stderr.write(`BLOCKED: applied migrations changed since ${mergeBase.slice(0, 7)}:\n`);
for (const line of violations) process.stderr.write(`  ${line.replace("\t", "  ")}\n`);
process.stderr.write(
  "Never edit, rename or delete an applied migration. Restore it with `git checkout <merge-base> -- <path>` " +
    "and add a new, next-numbered file instead (.claude/rules/migrations.md).\n",
);
process.exit(1);

#!/usr/bin/env node
// owner: @vitalii-liashenko · why: an applied migration must never change, and a Bash write bypasses the Edit hook; CI and the PostToolUse hook both run this check · review-by: 2027-02-23
//
// Usage: node scripts/check-migrations.mjs [base-ref]   (default base-ref: origin/main)
// Compares the working tree with the merge-base of base-ref and HEAD, for db/migrations/ only.
// Fails when:
//   - an applied migration changed: any change other than adding a file (A), i.e. edit (M), delete (D), rename (R);
//   - an added .sql file does not sort after the last migration in the merge-base (lib/db.ts applies files in
//     name order, so a fresh DB would run it in a different order than an existing one);
//   - an added .sql file reuses a three-digit number that is already taken.
// Committed and uncommitted tracked changes both count.
// Exit 0 = ok, 1 = violation, 3 = base not found.

import { execFileSync } from "node:child_process";

const base = process.argv[2] ?? "origin/main";

function git(args) {
  // Keep paths intact: whitespace may be part of a name in NUL-delimited output.
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

let mergeBase;
try {
  mergeBase = git(["merge-base", base, "HEAD"]).trim();
} catch {
  process.stderr.write(`check-migrations: cannot find a merge-base of ${base} and HEAD. Fetch the base branch first.\n`);
  process.exit(3);
}

// --no-renames: a rename shows as D + A, so the deleted (applied) name is reported.
// With -z, Git emits status\0path\0 pairs without quoting Unicode or special characters.
const fields = git(["diff", "--no-renames", "--name-status", "-z", mergeBase, "--", "db/migrations"])
  .split("\0");
fields.pop(); // Git terminates every record with NUL (empty output also splits to [""]).
const changes = [];
for (let i = 0; i < fields.length; i += 2) {
  changes.push({ status: fields[i], path: fields[i + 1] });
}
const violations = changes.filter(({ status }) => status !== "A");

if (violations.length > 0) {
  process.stderr.write(`BLOCKED: applied migrations changed since ${mergeBase.slice(0, 7)}:\n`);
  for (const { status, path } of violations) process.stderr.write(`  ${status}  ${path}\n`);
  process.stderr.write(
    "Never edit, rename or delete an applied migration. Restore it with `git checkout <merge-base> -- <path>` " +
      "and add a new, next-numbered file instead (.claude/rules/migrations.md).\n",
  );
  process.exit(1);
}

// Order and numbering of added migrations. Plain sort() matches lib/db.ts.
const baseName = (p) => p.split("/").pop();
const baseFiles = git(["ls-tree", "-z", "--name-only", mergeBase, "--", "db/migrations/"])
  .split("\0")
  .filter((f) => f.endsWith(".sql"))
  .map(baseName)
  .sort();
const last = baseFiles.at(-1) ?? "";
const added = changes.map(({ path }) => baseName(path)).filter((f) => f.endsWith(".sql")).sort();

const problems = [];
for (const f of added) {
  if (f <= last) problems.push(`${f}: sorts before or at the last applied migration ${last}; it must come after it`);
}
const taken = new Map(baseFiles.map((f) => [f.slice(0, 3), f]));
for (const f of added) {
  const num = f.slice(0, 3);
  const other = taken.get(num);
  if (other) problems.push(`${f}: number ${num} is already used by ${other}`);
  else taken.set(num, f);
}

if (problems.length === 0) process.exit(0);

process.stderr.write("BLOCKED: new migrations are out of order or reuse a number:\n");
for (const p of problems) process.stderr.write(`  ${p}\n`);
process.stderr.write(
  `Rename the new file to the next free number after ${last || "the last migration"} ` +
    "(.claude/rules/migrations.md).\n",
);
process.exit(1);

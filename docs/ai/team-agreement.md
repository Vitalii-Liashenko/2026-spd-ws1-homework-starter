# Team AI agreement — Iron Born

<!-- owner: @vitalii-liashenko · review-by: 2027-02-23 · change it by PR, CODEOWNERS approve -->

One page. How far agents may go in this repo, how we check their work, who owns the harness.

## 1. Autonomy matrix

Levels: **L0** no agent · **L1** agent suggests, human writes · **L2** agent writes, human reviews every line ·
**L3** agent writes and runs checks, human reviews the PR · **L4** agent merges when gates are green, human audits samples (not used yet).

| Change type | Level | Evidence that earns this level | Who signs off |
|---|---|---|---|
| Tests only (`lib/tasks.test.ts`) | L3 | `npm test` green; a new test fails on the old code and passes on the new | PR reviewer |
| Business rules (`lib/tasks.ts`) | L2 | Every rule change has a test in the same PR; `npm test` and `npm run typecheck` green; human reads every line | Tech lead (@vitalii-liashenko) |
| Route handlers (`app/api/**`) | L3 | `npm run typecheck` and `npm test` green; handler only parses input and calls `lib/`, no business rules | PR reviewer |
| New migration (new numbered file in `db/migrations/`) | L2 | `npm test` green; `git diff --name-status origin/main...HEAD -- db/migrations/` lists only `A` (added) lines, no `M`/`D`/`R`; rollback note in the PR | Tech lead (@vitalii-liashenko) |
| Editing an applied migration | L0 | Blocked by the `PreToolUse` hook for Edit/Write/MultiEdit (`.claude/hooks/block-applied-migration.mjs`); Bash `sed -i`, `perl -i`, `node -e` are refused by `deny` rules (first layer only, easy to get around); any Bash write is reported by the `PostToolUse` hook (`.claude/hooks/check-migrations-after-bash.mjs`) and blocked in CI by `migrations-guard` (`.github/workflows/migrations-guard.yml`, must be a required check) | — |
| Harness files (`AGENTS.md`, `.claude/**`, `docs/ai/**`) | L1 | Agent drafts, a human writes the final text; behaviour changes need an A/B note | CODEOWNERS |

Rule of thumb: a change type goes one level up only when its check is cheap, independent of the agent, and runs every time.

## 2. Who owns agent output

The person who opens the PR owns it as if they wrote it.

## 3. Harness owners

- `AGENTS.md`, `.claude/**`, `docs/ai/**`: @vitalii-liashenko (see `.github/CODEOWNERS`)
- **Tech lead:** @vitalii-liashenko (review-by 2027-02-23). Signs off business rules (`lib/tasks.ts`) and new migrations (`db/migrations/`). Enforced by CODEOWNERS and the branch-protection setting "Require review from Code Owners".

## 4. How rules change

1. Anyone opens a PR that touches `AGENTS.md`, `.claude/**` or `docs/ai/**`, with the reason in the PR body and the rule's header (`owner`, `why`, `review-by`).
2. A CODEOWNERS member approves. A change that alters agent behaviour also needs an A/B note (`docs/ai/ab-note.md`) with at least 2 runs on each side.
3. Rules and hooks are merged only when their header is complete.
4. When `review-by` passes, the owner re-checks the rule and either extends the date with a new PR or removes the rule.

## 5. Personal vs team

Personal preferences: `~/.claude/CLAUDE.md`, `.claude/settings.local.json` (git-ignored). No `CLAUDE.md` / `CLAUDE.local.md` in the repo.

## 6. Permissions and hooks: why each one exists

`.claude/settings.json` has no room for comments, so this table is its header. Owner for all rows: @vitalii-liashenko. Review-by for all rows: 2027-02-23.

| Entry in `.claude/settings.json` | Kind | Why |
|---|---|---|
**Deny rules are only the first layer.** They match a command prefix and are easy to get around (`rm -r -f`, `sed -E -i`, `python -c`, `cp`). The real protection for migrations is the `PostToolUse` hook and CI.

| Entry in `.claude/settings.json` | Kind | Why |
|---|---|---|
| `Read(./.env)`, `Read(./.env.local)`, `Read(./.env.*)` | deny | secrets must not enter the agent's context; `.env.*` also hides `.env.example`, which is acceptable |
| `Bash(rm -rf:*)`, `Bash(rm -fr:*)` | deny | irreversible deletion |
| `Bash(git push --force:*)` | deny | rewrites shared history |
| `Bash(sed -i:*)`, `Bash(sed -Ei:*)`, `Bash(sed --in-place:*)` | deny | in-place edit of a migration through Bash, which the `PreToolUse` hook does not see |
| `Bash(perl -pi:*)`, `Bash(perl -i:*)` | deny | the same in-place Bash edit, done with Perl |
| `Bash(node -e:*)`, `Bash(node --eval:*)` | deny | an inline script can write any file (`fs.writeFileSync`) and so edit a migration through Bash, past the `PreToolUse` hook; real scripts live in files and go through review |
| `Bash(npm run db:reset:*)` | ask | deletes the local SQLite file |
| `Bash(git push:*)`, `Bash(git commit:*)` | ask | publishes or records work; a human confirms |
| `Bash(npm test)`, `Bash(npm run typecheck)`, `Bash(git status:*)`, `Bash(git diff:*)` | allow | read-only or verification commands |
| `PreToolUse` hook `block-applied-migration.mjs` (matcher `Edit\|Write\|MultiEdit`) | hook, exit 2 | editing an applied migration makes databases that already ran it diverge; "applied" = present in the merge-base with `origin/main`, the same rule as CI |
| `PostToolUse` hook `check-migrations-after-bash.mjs` (matcher `Bash`) | hook, exit 2 | a Bash write to an applied migration is reported to the agent right after the command; it cannot undo the change, CI is the enforcement |

Outside `settings.json`, in GitHub:

| Check | Kind | Why |
|---|---|---|
| `migrations-guard / guard` (`.github/workflows/migrations-guard.yml`) | required status check | blocks a PR that edits, renames or deletes an applied migration, or adds one out of order or with a used number |
| `migrations-guard / test` | required status check | runs `npm test` (including the hook and `check-migrations` tests) and `npm run typecheck`, so a broken guard fails the PR |

Both jobs must be set as required in branch protection for `main`.

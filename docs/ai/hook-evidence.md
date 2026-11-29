# Hook and permission evidence

<!-- owner: @vitalii-liashenko · why: shows the migration guards fire as described, for the PR reviewer · review-by: 2027-02-23 -->

Captured on 2026-11-29 (Windows 11, Node v26.13.1, Claude Code 2.1.332), from the repo root, with `CLAUDE_PROJECT_DIR` set to the repo.
The live-session log is git-ignored, so the lines below are pasted here for the PR. The procedure is in [hook-test.md](hook-test.md).

## 1. PreToolUse hook blocks an applied migration (exit 2)

Command: `node .claude/hooks/block-applied-migration.mjs < docs/ai/sample-payload.json`

```
BLOCKED: db/migrations/001_create_tasks.sql is an applied migration. Never edit or rename it. Add a new, next-numbered file in db/migrations/ instead (see .claude/rules/migrations.md).
exit=2
```

Log line written by the same run (the suffix shows how "applied" was decided: in the merge-base with `origin/main`):

```
2026-11-29T19:44:19.278Z BLOCK Edit applied migration db/migrations/001_create_tasks.sql (merge-base)
```

## 2. Other PreToolUse cases

| Input | Exit | Why |
|---|---|---|
| `Write` to a new file `db/migrations/099_probe.sql` | 0 | not in the merge-base, so it is a new migration; logged as `2026-11-29T19:44:19.597Z ALLOW Write new migration db/migrations/099_probe.sql (merge-base)` |
| stdin is not JSON | 0 | by design: a payload the hook cannot read is not blocked |
| `Bash` `sed -i … db/migrations/002_…` | 0 | this hook matches only Edit/Write/MultiEdit. `sed -i` is refused by the `deny` rule (section 4); any other Bash write is caught by the `PostToolUse` hook (section 3), and CI `migrations-guard` blocks the PR in the end |

## 3. PostToolUse hook reports a Bash write to an applied migration (exit 2)

Run in a throw-away git repo (not this one, so no real migration was touched): `001_create_tasks.sql` committed,
`origin/main` pointed at it, then the file overwritten as `echo x > …` would do.

Command:

```bash
echo '{"tool_name":"Bash","tool_input":{"command":"echo x > db/migrations/001_create_tasks.sql"}}' \
  | CLAUDE_PROJECT_DIR="$T" node .claude/hooks/check-migrations-after-bash.mjs
```

Output:

```
BLOCKED: applied migrations changed since 89bf022:
  M  db/migrations/001_create_tasks.sql
Never edit, rename or delete an applied migration. Restore it with `git checkout <merge-base> -- <path>` and add a new, next-numbered file instead (.claude/rules/migrations.md).
exit=2
```

The hook cannot undo the write; exit 2 shows this message to the agent so it restores the file. CI is the enforcement.

## 4. `deny` rule `Bash(sed -i:*)` blocks the Bash bypass

Check made on 2026-11-24 with `claude -p` in the repo, `--allowedTools "Bash(sed:*)"` (so the CLI allows every `sed`), and two commands:

- `sed -n 1p AGENTS.md`: ran, printed `# Team Tasks`. Control: the allow rule works.
- `sed -i 's/x/y/' docs/ai/hw-probe-missing.txt`: not run, listed in `permission_denials`. The file does not exist, so nothing could change even if it had run.

Since `sed:*` is allowed, the refusal comes from the `deny` rule for `sed -i`.

## 5. Tests and typecheck

- `npm test`: 5 files, 34 tests passed.
- `npm run typecheck`: exit 0.

# Evidence — TASK-7 whole-hours

- Revision: `5a70fdfd8f1e0ee3e38837c1fbbd54f933f38f66` (`git rev-parse HEAD` before this file was written; no tracked or staged changes, only the untracked `docs/ai/homework-1.2-guide.uk.md`, which is not part of the change)
- Ran: 2026-11-30 22:48 (+02:00), Windows 11 (Git Bash, MINGW64_NT-10.0-26300), Node v26.13.1
- Who ran it: Claude Code (Claude Sonnet 5.5), driven by @Vitalii-Liashenko

## `npm test`

```text
> ws1-homework-starter@0.1.0 test
> vitest run


 RUN  v5.1.0 C:/notwork/2026-spd-ws1-homework-starter


 Test Files  6 passed (6)
      Tests  56 passed (56)
   Start at  22:48:02
   Duration  10.13s (tests 99%)

```

Exit code: 0

## `npm run typecheck`

```text
> ws1-homework-starter@0.1.0 typecheck
> tsc --noEmit

```

Exit code: 0

## Not verified

- The tests were not run against the old code to confirm that the new ones fail there.
- `POST /api/tasks` is covered by `app/api/tasks/route.test.ts`, which calls the route handler directly with an in-memory DB. No real HTTP request to a running `npm run dev` server was made.
- No UI check (the UI is unchanged) and no check of the GitHub Actions run; CI results are linked from the PR.
- The spec approval by the author is not recorded in this evidence.

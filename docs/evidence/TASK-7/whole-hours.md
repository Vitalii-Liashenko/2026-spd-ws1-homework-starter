# Evidence — TASK-7 whole-hours

- Revision: `2d6fe60c935cf785c456e50dc12536dc0329fb77` (`git rev-parse HEAD` before this file was written; no tracked or staged changes, only the untracked `docs/ai/homework-1.2-guide.uk.md`, which is not part of the change)
- Ran: 2026-11-30 23:05 (+02:00), Windows 11 (Git Bash, MINGW64_NT-10.0-26300), Node v26.13.1
- Who ran it: Claude Code (Claude Sonnet 5.5), driven by @Vitalii-Liashenko

## `npm test`

```text
> ws1-homework-starter@0.1.0 test
> vitest run


 RUN  v5.1.0 C:/notwork/2026-spd-ws1-homework-starter


 Test Files  6 passed (6)
      Tests  56 passed (56)
   Start at  23:05:20
   Duration  8.35s (tests 99%)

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
- The spec approval is recorded in `docs/specs/TASK-7.md` section 7 (the checked revision). It is not a review of the PR by another person, which is still pending.

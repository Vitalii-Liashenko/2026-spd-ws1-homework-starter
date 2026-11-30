<!-- owner: @vitalii-liashenko · status: APPROVED 2026-11-30 · ticket: docs/tickets/TASK-7.md -->

# Spec: TASK-7 — Estimates in whole hours

Ticket: [TASK-7](../tickets/TASK-7.md). Draft prepared by an agent; it takes effect only after the approval recorded in section 7.

## 1. Expected behaviour

When `estimateHours` is present in `createTask` / `POST /api/tasks`, it must be a JSON **number**, an **integer**, in the range **1..40 inclusive**. No coercion: the string `"3"` is not converted to `3`, and `1.5` is not rounded.

Any other value is a validation error:

- `createTask` throws `RuleViolation` with exactly `estimateHours must be a whole number 1..40` (replaces the old message `estimateHours must be 1..40`);
- `POST /api/tasks` answers **422** with `{ "error": "estimateHours must be a whole number 1..40" }`;
- nothing is written to the database (validation runs before the insert).

A valid estimate gives **201**. A task without `estimateHours` is still created with `estimateHours: null`.

The rule lives in `lib/tasks.ts`; the route handler stays thin and is not changed unless a test shows it must be.

| Input | Result |
|---|---|
| `1`, `40` | accepted |
| `0`, `41` | rejected |
| `1.5` | rejected |
| `"3"`, `"abc"` | rejected |
| field omitted | accepted, stored as `null` |

## 2. Acceptance criteria

1. `1` and `40` are accepted; `0`, `41`, `1.5`, `"3"` and `"abc"` are rejected with the message above.
2. `POST /api/tasks` returns 422 for a rejected estimate and 201 for an accepted one.
3. A task without `estimateHours` is created with `estimateHours: null`.
4. Every case in (1) has a unit test in `lib/tasks.test.ts`.
5. A rejected estimate leaves the `tasks` table unchanged.

## 3. Tests that prove each criterion

Unit tests in `lib/tasks.test.ts` (in-memory DB, as the existing tests):

| Criterion | Test (planned name) |
|---|---|
| 1 | accepts estimateHours 1 (lower bound) |
| 1 | accepts estimateHours 40 (upper bound) |
| 1 | rejects estimateHours 0 |
| 1 | rejects estimateHours 41 |
| 1 | rejects estimateHours 1.5 |
| 1 | rejects estimateHours "3" (string, no coercion) |
| 1 | rejects estimateHours "abc" |
| 3 | creates a task with estimateHours null when omitted |
| 5 | writes nothing to the database when the estimate is rejected |

HTTP behaviour of `POST /api/tasks` (criterion 2): covered by an automated route test if it can run without touching `data/tasks.db`; otherwise verified by an explicit request run and recorded honestly in the evidence file, including what was not automated.

Planned test names may change during implementation; the evidence file lists the final ones.

## 4. Non-goals

- No database migration; the column CHECK stays as it is.
- No UI change.
- No change to title rules or status transitions.
- No unrelated refactoring.

## 5. Decisions on ambiguous cases

These are proposals; the approver may change them in section 7.

- **Explicit `null`** (`{"estimateHours": null}`): treated like an omitted field — accepted, stored as `null`. This keeps today's behaviour; the ticket only speaks about omission.
- **Other non-number types** (boolean, array, object): rejected with the same message, as "not a number".
- **`NaN` / `Infinity`**: cannot arrive via JSON; if passed to `createTask` directly they are rejected (not whole numbers).
- **Large values** such as `1e3`: rejected by the range check.
- **Validation order**: title is checked first, then the estimate, as today.

## 6. Risks and rollback

- Clients that sent fractional or string estimates now get 422 instead of a stored value (or a 500 for `"abc"`). That is the intended fix.
- Already stored fractional estimates are not migrated or cleaned up (out of scope).
- Rollback: revert the merge commit; no schema or data change to undo.

## 7. Approval

Status: **approved** by the work's author, @Vitalii-Liashenko, on 2026-11-30.

- Approved text: the draft committed in `490bf76`, including the decisions in section 5 (explicit `null` treated as omitted; other non-number types rejected). Only this section and the header status changed afterwards.
- How recorded: the author told the agent in the Claude Code session to record the approval; the agent wrote this section on the author's instruction. Approval of the spec is separate from the review of the finished PR by another person.

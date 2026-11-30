<!--
Write answers outside these comments; comments are hidden in the rendered PR.
Examples are illustrative, not claims of completed work. Replace placeholders
with real values and report only checks, approvals and reviews that happened.
Use relative paths from the repository root in links, e.g. docs/specs/TASK-7.md.
-->

## Requirement

- Ticket:
  <!-- Explain where the requirement comes from by linking to the original ticket.
       Example: docs/tickets/TASK-7.md -->
- Spec:
  <!-- Link to the committed spec with acceptance criteria, test list and non-goals.
       Example: docs/specs/TASK-7.md -->

## Scope

- Changed:
  <!-- Describe what changed and why in 1–3 lines; keep one purpose per PR.
       Example: Fixed estimateHours validation in lib/tasks.ts and added tests
       for rejecting fractional values. -->
- Out of scope:
  <!-- State what this PR deliberately does not change.
       Example: No UI changes, migrations, title rules, status transitions
       or unrelated refactoring. -->

## Verified, and how

- Revision:
  <!-- Provide the full SHA checked with a clean working tree, not the later
       evidence-only commit. Example: paste the output of git rev-parse HEAD
       captured immediately before running the checks. -->
- Commands and results:
  <!-- List exact commands, observed results and exit codes; keep raw output in
       evidence. Capture each exit code immediately after the corresponding command.
       Example format: npm test — N tests passed, exit code 0;
       npm run typecheck — no type errors, exit code 0.
       Replace N with the actual count and report failures if any occurred. -->
- Evidence:
  <!-- Link to the evidence file with commands, raw output, exit codes and the
       checked SHA.
       Example: docs/evidence/TASK-7/whole-hours.md -->
- Tests that prove the acceptance criteria:
  <!-- Link to the test files and map their actual test names to criteria.
       Example format: "Reject fractions without a DB write" → ACTUAL_TEST_NAME in
       lib/tasks.test.ts.
       Repeat for the remaining criteria using real test names. -->

## Known gaps

<!-- Explain what was not verified and why. Write "None" only if there are no
     known gaps; unverified mandatory criteria still need to be checked before merge.
     Example: Manual browser testing was not performed because the UI was unchanged. -->

## Rollback

<!-- Describe concrete steps to undo the change and any data or config to restore.
     Example: On a new branch, run git revert -m 1 MERGE_SHA, run npm test and
     npm run typecheck, then open a rollback PR. First confirm that parent 1 of
     the merge commit is the previous main. No data restore is needed if this PR
     changed validation only and did not modify stored data or the schema. -->

## Agent involvement

- Tool and actual model:
  <!-- Identify the tool and model actually used; do not guess or copy an example
       model name. Use "None" only for fully manual work.
       Example format: Claude Code (ACTUAL_MODEL); replace ACTUAL_MODEL with the
       model used in the session, or state explicitly if it is unknown. -->
- Work performed:
  <!-- Describe the agent's actual contribution, consistent with Assisted-by trailers.
       Example: Drafted the spec, implemented validation, added tests and prepared
       evidence. List only work the agent really performed; use "None" if manual. -->

## Accountable

- Author:
  <!-- Identify the human responsible for correctness and support after merge.
       Example: @AUTHOR — accountable for this change. -->
- Human reviewer:
  <!-- Identify another person who reviewed the PR; the author and an agent cannot
       replace this review. Include a link to the actual review when available.
       Example: @REVIEWER — review: #pullrequestreview-REVIEW_ID
       If review has not happened, state "pending" rather than claiming approval. -->

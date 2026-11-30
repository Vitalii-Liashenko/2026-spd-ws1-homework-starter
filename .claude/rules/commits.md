<!-- owner: @vitalii-liashenko · why: a merged change must be traceable per commit to its requirement, to the agent that helped, and to the evidence that was checked; a PR checkbox "AI used: yes/no" cannot be audited per commit, and CI (trace-gate) reads these trailers · review-by: 2027-02-23 -->

# Commit trailers

Every commit of a traced change ends with trailers (last paragraph, one per line):

- `Refs: <KEY>` — always, e.g. `Refs: TASK-7`. The branch is `<KEY>-<slug>`, the PR title starts with `<KEY>`. Merge commits are skipped by the trace gate.
- `Assisted-by: <tool> (<model>)` — when an agent wrote or changed any part of the commit; omit for human-only commits. Record the model actually used; never copy a model name from an example.
- `Evidence: docs/evidence/<KEY>/<slice>.md` — only on the commit that adds or updates the evidence file (commands, outputs, exit codes and the SHA they ran on). The evidence commit changes evidence files only. Do not invent evidence for earlier commits.

`Assisted-by:` does not replace a required `Co-Authored-By:` line; keep both when both apply.

## Example

```text
Reject fractional estimates

estimateHours must be a whole number 1..40; the API answers 422 otherwise.

Refs: TASK-7
Assisted-by: Claude Code (<actual model used>)
```

Evidence commit (evidence files only):

```text
Add TASK-7 evidence

Refs: TASK-7
Assisted-by: Claude Code (<actual model used>)
Evidence: docs/evidence/TASK-7/whole-hours.md
```

Single-line form (git 2.32+; works in PowerShell, cmd and Git Bash):

```bash
git commit -m "Reject fractional estimates" --trailer "Refs: TASK-7" --trailer "Assisted-by: Claude Code (<actual model used>)"
```

Check what git parsed: `git log -1 --format="%(trailers)"`.

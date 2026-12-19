---
name: jx-maintain-formal
description: Sync formal verification models with code changes since sync_commit, distinguishing verification drift from real product bugs. Use for /jx-maintain-formal.
disable-model-invocation: true
---

# jx-maintain-formal

A formal proof passing on a stale model is dangerous because it looks like certainty while describing deleted code. Never edit product code during this pass.

## Steps

1. **Discover checks**: Read each `formal-*` skill to extract covered files/functions, bounds, runner command, and `sync_commit`.
2. **Baseline run**: Execute as-is and record pass/fail without judging yet.
3. **Inspect git diff since `sync_commit`**: Review every commit touching covered code (including renames, moves, or new writers to guarded state). Classify each diff:
   - `No effect` (formatting/comments/uncovered path)
   - `Drift` (step granularity, branches, or value ranges changed)
   - `Intended contract change` (evidence in PR/issue/tests says the promise changed)
   - `Bug candidate` (code changed without evidence of intended contract change)
4. **Update model from code (not from desired pass)**: Align model/harness to current code first, then rerun.
5. **Judge & mutation-verify**:
   - **Pass**: Inject a fresh break against the updated path to prove the check can still fail, then revert the break.
   - **Fail**: Replay the counterexample step-by-step against real code. If reproducible, report as `bug` with introducing commit, plain-language trace, and harm; if impossible in code, fix the modeling error.
6. **Advance `sync_commit`**: Update covered paths and `sync_commit` only for `in_sync` / `updated` checks, in a standalone PR separate from any product fix.

## Verdict Per Check

Report strictly one of: `in_sync`, `updated`, `bug`, `updated+bug`, or `blocked`.

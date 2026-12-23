---
name: jx-swarm
description: Fan out N parallel workers across independent slices (multi-repo audits, package sweeps, contract parity checks) or parallel races, drain results strictly, and return one consolidated report. Use for /jx-swarm.
disable-model-invocation: true
---

# jx-swarm

Parallelize independent, seam-separated work with strict result contracts—never paste raw worker dumps into the main thread (`principle-guard-the-context-window`).

## Phase A: Frame

1. **Done predicate**: State the exact verifiable condition and consolidated report shape.
2. **Choose swarm shape**:
   - **Partition**: disjoint slices (one repo, package, schema, or review angle per worker).
   - **Race**: N workers on one hard brief; declare the selection rule up front (`first-pass`, `rank-all`, or `best-of`).
   - **Mixed**: slices with multiple arms per slice.
3. **Model selection**: Read `roles.swarm_workers` from `~/.config/jxstack/models.json` (fallback: session model or fast worker model). For model races, name each arm's model explicitly.
4. **Isolation**: Every writing worker gets its own git worktree (`Workspace: "branch"` / `isolation: "worktree"`) or dedicated output directory (`principle-separate-before-serializing-shared-state`). Every verification or measurement brief pins exact commit SHAs and sample method.

## Phase B: Fan Out

Launch all N workers in one parallel turn using the active harness's subagent tool (see `../../docs/harness/<tool>.md`). Every brief stands alone:
- First line: `Read <jxstack>/skills/jx-mode/worker.md before anything else.`
- Goal, exact slice/arm, pinned SHA(s), verification commands, and required output format: `PASS`, `ISSUES`, or `BLOCKED` with verbatim evidence (report *every* proven issue, not only the first).

## Phase C: Aggregate

- Drop any worker result that omitted required SHAs, commands, or verification methods; respawn that slice once with a fresh subagent.
- After a second miss, record an explicit **gap**—a gap never counts as `PASS`.
- Deduplicate issues by root cause and verify critical failures on the real tree.

## Phase D: Report

Return one compact consolidated report:
- Result table (`Slice / Arm | Model | Status | Key Evidence / Issue`)
- Proven issues (one line each with `file:line` and repro command)
- Explicit gaps or dropouts
- Selection rule applied (for races)

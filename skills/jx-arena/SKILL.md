---
name: jx-arena
description: Spawn N parallel candidates (across diverse models when available) at one design or implementation brief, cross-judge against explicit criteria, graft the strongest parts cleanly, and verify on the real surface. Use for /jx-arena.
disable-model-invocation: true
---

# jx-arena

Use `/jx-arena` for high-leverage or contested architectural, schema, UX, or algorithm choices where a single attempt risks locking in the wrong shape.

## Phase A: Frame

1. **Name the artifact**: State the exact deliverable (schema DDL, contract, module design, or implementation) every candidate produces.
2. **Define the rubric (3–6 gradeable criteria)**: Include hard industrial invariants (single-writer ownership, mass/ledger conservation, lock ordering, air-gap safety, no-AI fallback) plus maintainability. Keep the rubric for Phase C/D; candidates see only the task brief.
3. **Select runners**: Read `roles.arena_runners` from `~/.config/jxstack/models.json` (default: 2–3 distinct vendor/model families available in the current harness, or `inherit-parent` repeated with distinct design prompts if single-vendor—note `single-vendor-arena`).
4. **Isolate outputs**: Give each candidate its own git worktree (`Workspace: "branch"` / `isolation: "worktree"`) or scratch folder under `$TMPDIR/jx-arena-<slug>/candidate-<n>/` (`principle-separate-before-serializing-shared-state`).

## Phase B: Fan Out

Spawn all N candidates in one parallel batch. Each candidate receives:
- First line: `Read <jxstack>/skills/jx-mode/worker.md before anything else.`
- Exact task brief, grounding file paths, and its isolated output path.
- Instruction to return the artifact plus a concise rationale naming alternatives considered and rejected.

If a candidate fails or drops out, continue with N-1 and record the dropout.

## Phase C: Cross-Judge

Spawn one read-only judge from `roles.arena_judge_pool` in `~/.config/jxstack/models.json`, choosing a vendor different from the parent model whenever available. Pass anonymized candidate paths (`candidate-1`, `candidate-2`, ...) and the Phase A rubric. The judge scores criterion by criterion and recommends a base.

## Phase D: Pick a Base

Read every candidate end to end yourself, score each criterion against the rubric, and compare with the cross-judge. Agreement confirms the base; disagreement exposes bias or an ambiguous rubric—resolve from evidence before picking. On a tie, pick the smaller surface and clearer single-owner boundary (`principle-laziness-protocol`).

## Phase E: Graft

Inspect losing candidates for 1–2 genuinely superior ideas (an edge case, a cleaner DB constraint, a sharper invariant check). Fold each graft in coherently by hand under one mental model—never paste mechanically. If candidates converged on one shape, ship the consensus without forced grafting.

## Phase F: Verify & Report

Verify the synthesized artifact on the real runtime/test surface (`principle-prove-it-works`). Return:
- Selected base and why
- Cross-judge verdict (or `single-vendor-arena` note)
- Grafts accepted (with source candidate) and ideas rejected
- Verification commands and verbatim results

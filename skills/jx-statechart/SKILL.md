---
name: jx-statechart
description: Turn TLA+ models (via TLC) or Lean 4 proofs into operator-readable Mermaid statecharts, shortest bug paths, and axiom audits so engineers and factory managers can verify behavior visually. Use for /jx-statechart.
disable-model-invocation: true
---

# jx-statechart

Translate formal checks into plain domain language without letting diagrams drift from verified models.

## TLA+ Mode

1. Write invariants in business terms (`NoOverAllocation`, `NoDeadlock`, `SLAClockMonotonic`) and name each `Next` action distinctly (never a monolithic unnamed step).
2. Run TLC in a scratch directory outside the checkout; keep constants bounded (≤ 500 states for full Mermaid statechart, or bug-path-only rendering above 500 states).
3. Map raw TLA+ state/action names to plain operator terms (e.g. "Waiting Quality Release", "Re-inspection Reduces Released Qty") via a pure view mapping; target ≤ 20 arrows by coalescing equivalent non-bug states while **never** hiding a broken state or bug path.
4. Emit `chart.mmd` (`stateDiagram-v2`) + `report.md` listing each broken invariant, plain-language harm, and shortest numbered path.
5. **Mandatory code replay**: Replay every bug path against real Go/PG/TS code as an automated test before reporting it as a product bug.

## Lean 4 Mode

1. Elaborate the target theorem in an isolated copy (keep `.lake/` out of the git checkout).
2. Emit `lemmas.mmd` (`flowchart TD` dependency graph) and `report.md` auditing axioms.
3. Enforce strict trust boundary:
   - **PASS (`0`)**: Closed proof using at most `propext`, `Classical.choice`, `Quot.sound`.
   - **FAIL (`1`)**: Any `sorry`, open goal, `native_decide`, `Lean.ofReduceBool`, or custom axiom.
   - **Never** let a view layer hide an unproven lemma, `sorry`, or custom axiom.

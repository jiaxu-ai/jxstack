---
name: jx-statechart
description: Executable zero-dependency compiler that turns TLA+ models (live TLC or offline DOT/output) or Lean 4 proofs into operator-readable Mermaid statecharts, shortest bug paths, and strict axiom audits. Use for /jx-statechart.
disable-model-invocation: true
---

# jx-statechart

Translate formal checks into plain domain language with a sound, zero-dependency compiler (`scripts/jx-statechart`) so diagrams can never drift from verified models or hide unproven gaps.

## Executable CLI (`Node >= 22`, zero npm dependencies)

```bash
# TLA+ live (requires tlc on PATH or TLC_JAR)
<skill-dir>/scripts/jx-statechart SPEC.tla [--config SPEC.cfg] [--view view.mjs] --out "$TMPDIR/sc-out"

# TLA+ air-gapped / offline from captured TLC dump & output
<skill-dir>/scripts/jx-statechart --dot states.dot [--tlc-out tlc.out] [--view view.mjs] --out "$TMPDIR/sc-out"

# Lean 4 proof audit & Mermaid dependency/proof charts
<skill-dir>/scripts/jx-statechart Proof.lean TheoremName [--view view.mjs] [--tactics] --out "$TMPDIR/lean-out"

# Lean 4 offline from pre-extracted facts JSON
<skill-dir>/scripts/jx-statechart --facts facts.json [--view view.mjs] [--tactics] --out "$TMPDIR/lean-out"
```

Always point `--out` at a new/empty directory under `$TMPDIR` so generated charts stay out of git checkouts.

## TLA+ Mode

1. Write invariants in business terms (`NoOverAllocation`, `NoDeadlock`, `SLAClockMonotonic`) and name each `Next` action distinctly.
2. Provide an optional `--view view.mjs` exporting pure `title`, `state(vars)`, `step(action, from, to)`, and `group(vars)` functions to translate raw TLA+ state variables into shop-floor / operator language.
3. **Hard soundness guarantees (exit `2` if violated)**:
   - A view cannot merge states breaking different invariant sets into one misleading state (`breaks` = all underlying model states break; `mayBreak` = some break).
   - A view cannot hide (`return null`) any step required by a shortest counterexample path, nor hide all outgoing transitions from a chart state that can step.
4. Above 500 distinct states (`--budget`), the compiler renders bug paths only and writes full state counts + shortest paths in `report.md`.
5. **Mandatory code replay**: Replay every bug path in `report.md` against real Go/PG/TS code as an automated test before filing it as a product bug.

## Lean 4 Mode

1. Elaborates `FILE.lean` in an isolated scratch copy with `#print axioms <THEOREM>` (keeping `.lake/` out of the repo) and audits theorem dependency graphs (`lemmas.mmd`, `Arrows mean uses`) and tactic proof trees (`proof.mmd`, optional `--tactics`).
2. **Strict fail-closed trust boundary**:
   - **Exit `0` (`PASS`)**: **Only** when Lean kernel elaboration succeeded (`elaborated: true`), every reachable dependency is present, zero diagnostics occurred, and kernel-reported axioms are a subset of `propext`, `Classical.choice`, and `Quot.sound`.
   - **Exit `1` (`FAIL`)**: Any Lean compilation error, `sorry`, `admit`, `sorryAx`, `native_decide` / `Lean.ofReduceBool`, custom axiom (including node-level axioms), or unproven dependency (highlighted with thick `==>` paths).
   - **Exit `2` (`UNVERIFIED` / `SoundnessError`)**: Missing reachable dependency in `--facts`, static-source-only preview without Lean kernel elaboration (charts still render, `formal_check.status: "UNVERIFIED"`), or a `--view` module attempting to hide the target theorem, a `sorry`/axiom/native node, or any lemma resting on an unproven gap.
3. Clean supporting lemmas hidden by `--view` have transitive edges bridged automatically so axioms are never dropped.

## TLA+ Fail-Closed Verdict Rules

- **Exit `0` (`PASS`)**: Requires TLC verification output confirming `Model checking completed. No error has been found.`, zero checker/parse/semantic errors, zero broken invariants, and live exit code `0`.
- **Exit `1` (`FAIL`)**: Model invariant, deadlock, or temporal property violated (with shortest counterexample path).
- **Exit `2` (`ERROR` / `UNVERIFIED` / `SoundnessError`)**: TLC parse/semantic/runtime error, non-zero TLC crash without counterexample, truncated log missing completion confirmation, `--dot`-only without `--tlc-out` (charts still render with `formal_check.status: "UNVERIFIED"`), or `--view` hiding a bug-path step.

## Receipt Integration

Every run emits `facts.json` containing a `proof_receipt_gate.formal_check` block ready to embed in `jx-proof-receipt.json`.

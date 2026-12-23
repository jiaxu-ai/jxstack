# 05 · Formal Proofs & Executable Statecharts

Use formal methods where concurrency races, retry storms, ledger conservation, or numerical bounds exceed what unit tests can reach.

## Workflow

1. **Create (`/jx-create-formal`)**: Pick the lightest sound tool—TLA+/Quint for distributed/concurrent state machines, Lean 4 for arithmetic/conservation/interval proofs, DST/property testing for replayable schedules—and record `sync_commit` in `.agents/skills/formal-<area>/SKILL.md`.
2. **Sync (`/jx-maintain-formal`)**: After code changes past `sync_commit`, update the model and distinguish **model drift** from a **real product bug**.
3. **Visualize & Audit (`jx-statechart`)**:
   ```bash
   # TLA+ live or air-gapped offline from captured TLC DOT/output
   ~/.jxstack/skills/jx-statechart/scripts/jx-statechart --dot states.dot --tlc-out tlc.out --view view.mjs --out "$TMPDIR/sc"

   # Lean 4 proof audit (lemmas.mmd + proof.mmd + axiom check)
   ~/.jxstack/skills/jx-statechart/scripts/jx-statechart Proof.lean TheoremName --out "$TMPDIR/lean"
   ```

## Hard Soundness Guarantees

- **Exit `0`**: Verified (`PASS`). For Lean 4, only standard axioms (`propext`, `Classical.choice`, `Quot.sound`) are allowed.
- **Exit `1`**: Real finding—broken TLA+ invariant/deadlock, or Lean `sorry` / `admit` / `native_decide` / custom axiom (highlighted with thick `==>` paths).
- **Exit `2`**: Soundness rejection—a `--view` module tried to hide a bug-path step, merge different broken rule sets, or hide a `sorry`/axiom/target theorem.
- **Mandatory Code Replay**: Every TLA+ counterexample path must be replayed against real Go/PG/TS code as an automated test before filing a product bug.

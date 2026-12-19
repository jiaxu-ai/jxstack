# Playbook: Formal Proof & Drift Sync

Use for creating or updating TLA+/Quint models, Lean 4 proofs, or Deterministic Simulation Testing (DST) harnesses.

1. **Select highest-cost target**: Pick an invariant where a break causes irreversible ledger, concurrency, sovereignty, or physical damage and unit tests rarely reach the interleaving.
2. **Match tool to question**:
   - Interleavings, lock order, retries, timeouts, out-of-order messages → **TLA+ / Quint** (`TLC`).
   - Exact rational bounds, arithmetic equivalence, conservation for all sizes → **Lean 4**.
   - Full-code randomized fault/interleaving replay → **DST / Property / Fuzz** (`rapid`, `fast-check`, `hypothesis`).
3. **1:1 fidelity + `sync_commit`**: Map every indivisible model action to an indivisible code transaction/step and record exact covered files + `sync_commit` SHA.
4. **Mandatory mutation proof** (`principle-mutation-proof-every-gate`): Break the real code or model (drop a check, reorder locks, remove idempotency guard) and prove the verifier catches it with a counterexample before reverting the break.
5. **Human-readable statechart**: Run `/jx-statechart` with a domain-language view module so business/shop-floor reviewers can inspect Mermaid state transitions or Lean lemma graphs without reading raw formal syntax.
6. **Replay counterexamples in real code**: Every formal bug path must be reproduced as a concrete automated test in the real codebase; if it cannot happen in code, fix the model drift first.
7. **Receipt**: Report verified properties, bounds/assumptions, `sync_commit`, mutation proof, Mermaid chart path, and unverified scope.

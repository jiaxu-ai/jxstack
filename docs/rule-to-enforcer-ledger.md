# Rule-to-Enforcer Ledger Template

Every repository adopting `jxstack` maintains a compact table pairing each engineering rule with its mechanical enforcer. When a rule has `none (prose only)` and agents violate it twice, `/jx-correct` must promote it up the pyramid and delete duplicate prose.

| Mistake Class | Pyramid Layer | Mechanical Enforcer | Mutation Proof |
| --- | --- | --- | --- |
| Secret, key, local path, or private IP leak | L2 Static | `jx-hygiene.mjs` | `tests/jx-hygiene.test.mjs` |
| Unbounded AI scaffolding / undocumented heuristic | L2 Static | `jx-scaffolding-debt.mjs` | `tests/jx-scaffolding-debt.test.mjs` |
| Raw `TRUNCATE` or missing `t.Parallel()` in Go DB tests | L2 Static | `jx-go-test-hygiene.mjs` | `tests/jx-go-test-hygiene.test.mjs` |
| Unverified PR / author self-certification | L3a / L5 | `jx-proof-receipt.mjs` | `tests/jx-proof-receipt.test.mjs` |
| Cross-domain SQL write or circular schema FK | L1 / L2 | `pg_constraint` DAG test + AST boundary ratchet | Negative edge & mutation tests |
| Concurrency race, over-allocation, double posting | L3b Formal / DST | TLA+ model + `sync_commit` + dual-connection DB race | Injected broken variant caught by TLC & Go test |

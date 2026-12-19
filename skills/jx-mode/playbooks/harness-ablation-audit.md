# Playbook: Harness Debt & Prose Ablation Audit

Use when upgrading local/cloud models, cleaning stale heuristics, or pruning bloated agent instructions.

1. **Inventory scaffolding & prose**: Run `jx-scaffolding-debt.mjs` to list all `[SCAFFOLDING-DEBT]` blocks and list all agent-facing markdown (`AGENTS.md`, skills, rules) with byte counts.
2. **Enforce first, delete dead prose**: Follow `/jx-no-prose`—promote any mechanically enforceable prose rule into a type, lint, ratchet, or test (with mutation proof), then delete the replaced prose completely.
3. **Run blinded A/B ablation on scaffolding**: On frozen blind eval benchmarks, compare **scaffolding ON vs scaffolding OFF** under the upgraded model using `/jx-benchmark-checklist` (rule out leakage, warm caches, or mismatched budgets).
4. **Retire met-bar scaffolding immediately** (`principle-scaffolding-has-an-expiry`): Delete every heuristic or prompt patch whose `RETIRE_WHEN` criterion is satisfied. Never preserve retired workarounds "just in case".
5. **Never touch deterministic contracts**: Do not weaken or remove database constraints, RLS roles, single-writer boundaries, Praxis pure rules, or OCCT/Dexel collision checks—these are permanent system-of-record contracts, not scaffolding debt.
6. **Receipt**: Report before/after byte sizes, scaffolding entries retired vs retained (with measured A/B delta), and newly promoted hard checks.

# 07 · Principles, No-Prose & Customization

## The 6-Layer Industrial Inverse Trust Pyramid

Trust mechanisms from strongest (L1) to weakest (L5):
1. **L1 · Physical & Ledger Architecture**: Composite FKs, RLS, append-only ledgers, single-source compiled rules, geometric kernels.
2. **L2 · Static Checks & Exact Ratchets**: Types, linters, `jx-hygiene.mjs`, `jx-go-test-hygiene.mjs`, `jx-scaffolding-debt.mjs`.
3. **L3a · Runtime & Mutation Proof**: `verify-<app>` + real DB/UI/HTTP side effects + mutation tests.
4. **L3b · Formal & Metamorphic Proof**: TLA+, Lean 4, `jx-statechart`, DST, geometric metamorphic relations.
5. **L4 · Minimal Prose & Progressive Skills**: Short `AGENTS.md` with Rule-to-Enforcer table + 28 on-demand leaf principles (18 core + 10 industrial iron laws).
6. **L5 · Independent Verifiers & Human Redlines**: `jx-verifier`, `/jx-interrogate`, TSV logs, explicit human sign-off on irreversible actions.

## Continuous Hardening Loop

- **Second repeat of a mistake → `/jx-correct`**: Promote it up the pyramid (architecture → types/lint/ratchet → behavior test → prose last), mutation-prove the new check, and delete the obsolete prose rule.
- **Periodic pruning → `/jx-no-prose`**: Inventory agent-facing markdown, delete anything already enforced by code/checks, and run blinded ablation on surviving prose and `[SCAFFOLDING-DEBT]` blocks when frontier models upgrade (`playbooks/harness-ablation-audit.md`).
- **Session learning → `/jx-reflect`**: Mine friction from finished sessions into durable skill edits or mechanical check backlog items.
- **Team overlay → `/jx-customize`**: Build a concise `<team>-mode` skill routing through `jxstack` underneath without ever weakening industrial redlines.

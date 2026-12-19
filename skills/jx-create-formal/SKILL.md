---
name: jx-create-formal
description: Create a project-local formal verification skill (TLA+, Quint, Lean 4, or DST) for high-cost industrial invariants where unit tests miss edge interleavings. Use for /jx-create-formal.
disable-model-invocation: true
---

# jx-create-formal

Unit tests sample cases you imagined. Formal verification checks every case within stated bounds or universally.

## 1. Choose Target & Tool From Code

Pick the strongest unverified promise in the repo where failure causes ledger corruption, deadlocks, over-allocation, double posting, or physical harm:
- Concurrency, lock ordering, retries, timeouts, out-of-order messages, SLA lifecycles → **TLA+ / Quint** (`TLC`).
- Numerical/rational interval bounds, compiler arithmetic equivalence, size-independent conservation → **Lean 4**.
- Full-implementation randomized interleaving & fault replay → **DST / Property** (`rapid`, `fast-check`, `hypothesis`).

## 2. Hard Quality Bar

- **1:1 code fidelity**: Every indivisible model action maps to a named function/transaction in the repo.
- **Able to fail (Mutation Proof)**: Inject a deliberate break (drop a guard, reorder locks, weaken an invariant) and show the checker catching it before reverting the break.
- **Findings stay findings**: Never weaken a property to make broken product code pass; report the counterexample in code terms and replay it as a real test.
- **Honest scope**: State exact bounds, assumptions, and uncovered paths.
- **Sync commit**: Record covered files, functions, and `sync_commit` SHA in the generated skill.

## 3. Generate & Prove Project Skill

Write `.agents/skills/formal-<area>/SKILL.md` (with frontmatter, covered files, `sync_commit`, one-command runner, `/jx-statechart` instructions for TLA+/Lean, and drift-vs-bug triage steps). Follow the generated skill once on a scratch break to confirm it catches the failure, then revert cleanly.

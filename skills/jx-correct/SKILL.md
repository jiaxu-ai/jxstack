---
name: jx-correct
description: Mine recent commits, reverts, and review comments for repeated mistake classes and promote each to architecture, types, lints, ratchets, or tests. Use for /jx-correct.
disable-model-invocation: true
---

# jx-correct

Assume every future contributor is an agent that opens two files, copies the nearest example, and takes the shortest path that compiles. Make the right path the path of least resistance.

## 1. Find Mistake Classes

Scan recent commits, reverts, PR review threads, workaround comments, and `AGENTS.md` rules. Group recurring errors into classes. A class qualifies once it has occurred **twice**.

## 2. Promote Up the Inverse Trust Pyramid

Fix each class at the highest level that works (one commit per class):
1. **Architecture / DB constraint**: Single owner, DAG/FK/RLS/trigger floor, delete dead legacy paths agents might copy.
2. **Types / Static Lint / Exact Ratchet**: Make bad code fail to compile or fail a lint/AST check whose error message names the exact replacement. If legacy violations already exist, lock them in an exact-count ratchet JSON (`reviewed-*.json`) so zero new violations can enter and resolved entries must shrink the ratchet.
3. **Behavior / Mutation Test**: Catch the bug class deterministically and prove the test fails on the original mistake.
4. **Prose Rule (Last Resort)**: Only for irreducible human judgment calls.

## 3. Prove & Maintain the Ledger

- Prove every new check fails on a real historical mistake (`principle-mutation-proof-every-gate`).
- Run the exact same check locally and in CI.
- Update the repo's Rule-to-Enforcer table in `AGENTS.md` and delete any prose rule now mechanically enforced.

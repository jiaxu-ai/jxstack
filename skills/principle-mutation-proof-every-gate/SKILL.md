---
name: principle-mutation-proof-every-gate
description: Every new lint, RLS guard, compiled-rule check, or formal property must be observed failing on a broken variant before being trusted.
disable-model-invocation: true
---

# Mutation-Proof Every Gate

A check you have never seen fail proves nothing.
- Whenever you add a linter rule, static AST guard, RLS policy check, differential test expectation, or TLA+/Lean invariant, deliberately inject a realistic break (drop a `WITH CHECK`, hand-edit generated Go, swap a mapping field, reorder locks) and verify the gate catches it.
- Revert the injected break cleanly and confirm the gate returns green.

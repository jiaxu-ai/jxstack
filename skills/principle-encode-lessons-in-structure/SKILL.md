---
name: principle-encode-lessons-in-structure
description: When the same correction happens twice, encode it as architecture, types, lint, ratchet, or test instead of adding prose.
disable-model-invocation: true
---

# Encode Lessons in Structure

Prose rules decay and get skipped silently. Whenever a mistake repeats twice, run `/jx-correct` to eliminate it at the highest feasible layer:
1. Architecture / DB constraint (impossible to write wrong)
2. Types / Lint / AST check / Ratchet (error message names the replacement)
3. Automated behavior or mutation test
4. Prose rule only for irreducible human judgment calls

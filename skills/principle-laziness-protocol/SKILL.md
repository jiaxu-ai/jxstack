---
name: principle-laziness-protocol
description: Bias toward deletion and the smallest verified change that solves the user's goal; reject speculative abstractions, extra layers, and unrequested scope.
disable-model-invocation: true
---

# Laziness Protocol

Every extra line of code, wrapper, flag, or config knob is future maintenance and bug surface.

- **Smallest verified diff**: Choose the minimal design that satisfies the goal and invariants cleanly.
- **Delete before abstracting**: Remove dead paths and single-caller indirection instead of wrapping them.
- **No speculative extensibility**: Do not invent plugin points, compatibility shims, or generic frameworks for hypothetical future callers.
- **Guardrail**: Laziness never skips verification, DB invariants, or safety gates—cut complexity, never proof.

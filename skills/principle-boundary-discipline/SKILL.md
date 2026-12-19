---
name: principle-boundary-discipline
description: Enforce strict validation and authorization at system, company, and process boundaries while keeping inner domain logic pure.
disable-model-invocation: true
---

# Boundary Discipline

- Enforce authentication, role switching, tenant/entity scoping, path traversal defense, and schema validation strictly at system boundaries (API handlers, DB role guards, Electron main process, ERP adapters).
- Keep inner domain rules pure and deterministic (no hidden IO, ambient clocks, or global mutable singletons) so they can be compiled, replayed, and formally verified.

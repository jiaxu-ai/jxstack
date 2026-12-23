---
name: jx-architect
description: Sketch data shapes, single-owner boundaries, lock order, and rollback paths before writing code that crosses modules, schemas, or IPC boundaries. Use for /jx-architect.
disable-model-invocation: true
---

# jx-architect

Stop before writing code whenever a change crosses a module, database schema, process, or repository boundary.

## Steps

1. **Trace all touched boundaries**: List every caller, database table/RLS role, OpenAPI/JSON-RPC contract, and downstream consumer affected.
2. **Name invariants first**: State what must never be violated (conservation, tenant/company scope, idempotency key, lock ordering, no-AI fallback, offline pinning).
3. **Sketch two distinct shapes**: Compare two concrete designs (types, table ownership, module boundaries, API signatures)—not trivial variations of one sketch.
4. **Pick the cleanest single-owner shape**:
   - Every piece of state has **one writer** (`principle-foundational-thinking`, `principle-separate-before-serializing-shared-state`).
   - Illegal states are unrepresentable in types or DB constraints (`principle-type-system-discipline`, `principle-db-floor-app-flex`).
   - Callers need to know the least possible; legacy APIs are migrated and deleted rather than wrapped forever (`principle-migrate-callers-then-delete-legacy-apis`).
5. **Define the verification seam**: Name the exact test, runtime surface, or mutation proof that will validate this shape before editing implementation files.

Pause at the sketch for irreversible or cross-repo changes; proceed directly into implementation for bounded local changes.

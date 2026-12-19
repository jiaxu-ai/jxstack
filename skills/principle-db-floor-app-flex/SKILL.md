---
name: principle-db-floor-app-flex
description: Enforce irreversible ledger, multi-entity, idempotency, and uniqueness invariants in PostgreSQL while keeping plant policies flexible in code/Praxis.
disable-model-invocation: true
---

# DB Floor, App Flex

Split invariants strictly by blast radius:
- **Database hard floor (PostgreSQL)**: Tenant/entity composite FKs, RLS role isolation, `UNIQUE(idempotency_key)` + immutable `request_hash`, append-only audit facts, time-range exclusions, and directional anti-over-allocation guards.
- **Application / compiled model flex layer**: Plant-specific buffers, tolerances, shift calendars, cross-DAG verification, and user-facing `need` guidance.

Never move ledger floors out of the database into app code alone, and never hardcode one plant's local custom into core DDL `CHECK` constraints.

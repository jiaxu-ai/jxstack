---
name: principle-dual-sovereignty-clean-core
description: Isolate external ERP adapters via centralized sovereignty bindings and Writeback/Side-Effect patterns; enforce semantic registration for all custom extension fields.
disable-model-invocation: true
---

# Dual Sovereignty & Clean Core

- Never connect directly to an external ERP's database or scatter external IDs into core tables; use one centralized external-binding registry specifying `ownership_mode` (`local_master`, `external_mirror`, `federated_writeback`).
- Separate **Writeback** (external master: call external API with operator identity + idempotency key first, then short local mirror commit) from **Side-Effect** (local master: atomic local commit + outbox with `Lookup` before `Submit`).
- Never allow anonymous `ext_*` / `Z_*` custom columns that blind AI agents; register business meaning, unit, precision, null semantics, sensitivity, and owner for every extension field.

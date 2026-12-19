# Playbook: External ERP Connector & Sync

Use for SAP, Yonyou, Kingdee, or third-party ERP integration and external sovereignty mappings.

1. **Sovereignty & Clean Core check** (`principle-dual-sovereignty-clean-core`): Never connect directly to an external ERP database and never scatter `sap_id`/`erp_id` columns across business tables. Bind exclusively through the centralized external-binding registry (`tenant, entity, instance, object_type, external_id`).
2. **Choose write pattern explicitly**:
   - External authoritative (`Writeback`): Persist intent first, call external API with user-attributed identity + idempotency key outside local PG locks, then commit read-only local mirror in a short transaction.
   - Local authoritative (`Side-Effect`): Commit local ledger + outbox atomically, then deliver asynchronously with `Lookup` before `Submit`.
3. **Immutable receipt discipline**: Treat external receipts as immutable evidence. On duplicate event key, compare object, version, source timestamp, and content hash in a fresh transaction; route mismatches to human review. Never let out-of-order stale receipts overwrite newer state.
4. **Five-fault injection proof**: Simulate and verify: (a) external succeeded + local timeout, (b) duplicate delivery retry, (c) out-of-order v1 arriving after v2, (d) permission revocation / manual takeover mid-flight, (e) missing receipt routed to pending audit.
5. **Formal sync check**: If protocol state transitions changed, update the ERP dual-sovereignty TLA+ model via `/jx-maintain-formal`.
6. **Receipt**: Report sovereignty mode, idempotency key formula, and all five fault-injection results.

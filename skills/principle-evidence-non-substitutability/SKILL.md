---
name: principle-evidence-non-substitutability
description: Keep oral observations, machine telemetry, formal work reports, and quality releases physically isolated and non-interchangeable.
disable-model-invocation: true
---

# Evidence Non-Substitutability

Factory evidence tiers have different legal and operational authority and must never substitute for one another:
1. **Shop-floor oral/visual observation** (short TTL): internal follow-up cue only.
2. **Machine activity / power telemetry**: cross-audit signal only (`connected != readable`, `power != run time`).
3. **Formal work report**: WIP progress and labor time only.
4. **Quality release**: the **sole** authoritative basis for finished-goods stock, shipment allocation, and firm delivery promises.

Reject any query, UI summary, or AI prompt that blends these four tiers.

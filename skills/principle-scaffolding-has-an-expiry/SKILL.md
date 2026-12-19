---
name: principle-scaffolding-has-an-expiry
description: Keep deterministic system-of-record contracts permanent, but tag temporary AI workarounds with [SCAFFOLDING-DEBT] (WHY + RETIRE_WHEN) and retire them via ablation.
disable-model-invocation: true
---

# Scaffolding Has an Expiry

Strictly separate two kinds of code:
- **Deterministic Contracts** (PG constraints, RLS, single-writer services, compiled domain rules, OCCT/Dexel collision kernels): permanent truth infrastructure—harden forever.
- **Temporary AI Scaffolding** (pixel heuristics, regex workarounds, long prompt patches compensating for current model limits): must carry a `[SCAFFOLDING-DEBT]` header declaring both `WHY:` and `RETIRE_WHEN:`. Run A/B ablation on every model upgrade and delete immediately once the model clears the bar without it.

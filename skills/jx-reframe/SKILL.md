---
name: jx-reframe
description: Teach authoritative engineering and neighboring-field terminology for what the operator is building, clarify where analogies break, and rewrite their description with precise terms. Use for /jx-reframe.
disable-model-invocation: true
---

# jx-reframe

Give the operator the exact technical vocabulary for what they are building so prompts, architecture reviews, and searches hit first-class engineering literature instead of vague descriptions. Start from their actual code, schemas, and words—never a vague summary.

## Steps

1. **Disambiguate problem shapes first**: If the description could describe 2–3 distinct problems, list each with its canonical name and the concrete observable sign that tells them apart, then pick the best match and say why.
2. **8–12 high-leverage expert terms** (ranked by how much each changes what gets built):
   - Term + plain one-sentence meaning.
   - Exact part of the operator's system/description it names.
   - One real, verified reference system, standard, or paper (e.g., ISA-95, ALCOA+, transactional outbox, double-entry ledger, metamorphic testing, deterministic simulation testing, B-Rep/Dexel kernel). Drop any citation you cannot verify.
   - What using this term unlocks when prompting an agent or designing the system.
3. **2–3 neighboring fields**: Fields that solved the same structural problem under different names (e.g., financial clearinghouses, avionics DO-178C, database WAL/MVCC, compiler IR verification). For each: what transfers cleanly, **where the analogy breaks**, and which terms to borrow.
4. **Blind spots**: Name 2–3 critical concerns the operator did not mention but must handle.
5. **Rewritten description**: Rewrite their problem statement concisely using the sharpened vocabulary. No filler.

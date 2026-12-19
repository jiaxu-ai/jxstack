---
name: principle-sequence-verifiable-units
description: Break multi-step work into small ordered commits where each unit ends in a green check (failing test before fix).
disable-model-invocation: true
---

# Sequence Verifiable Units

Order work so each commit proves itself independently:
- Bug fixes land the failing reproduction test before the minimal fix.
- Schema/contract/adapter changes land in dependency order with green checks at every step.
- Keep verification/skill/formal updates cleanly separated from product logic edits.

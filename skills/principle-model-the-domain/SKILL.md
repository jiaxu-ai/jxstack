---
name: principle-model-the-domain
description: Encode repeated business rules in a state machine, registry, or typed model instead of scattered conditionals.
disable-model-invocation: true
---

# Model the Domain

When logic branches repeatedly on the same flags or repeats shape assumptions across files, stop adding `if/else` patches. Encode the domain once in an explicit state machine, registry table, or compiled single-source model (e.g. Praxis TS → Go), and derive consumers from it.

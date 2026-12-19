---
name: principle-attack-the-premise
description: When two fixes sharing one assumption fail the same gate, stop patching and test that assumption directly.
disable-model-invocation: true
---

# Attack the Premise

When two consecutive attempts fail the same check or keep surfacing related symptoms, write down the shared assumption they both rely on and design a minimal experiment to falsify that assumption before writing a third patch.

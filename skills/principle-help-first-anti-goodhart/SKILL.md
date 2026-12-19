---
name: principle-help-first-anti-goodhart
description: Route exceptions to support with non-resetting SLAs, never auto-fine from unverified signals, and cross-audit for silent under-reporting.
disable-model-invocation: true
---

# Help-First & Anti-Goodhart

Punitive metrics on the shop floor create the "quiet board paradox" (zero reported exceptions while downstream scrap rises):
- Route missing evidence, rework, and exceptions to support roles first; SLA clocks start at first detection and never reset across page refreshes, handoffs, escalations, or policy revisions.
- Never automatically dock pay or rank workers from unverified observations, machine yellow lights, unattributed NCRs, or AI inferences; separate rework pay for third-party rework from blame assignment.
- Cross-check voluntary reporting rates against independent downstream metrics (CMM final inspection, customer returns, raw material usage) and emit neutral consistency-review items with an appeal path.

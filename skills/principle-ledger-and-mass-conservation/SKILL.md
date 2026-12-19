---
name: principle-ledger-and-mass-conservation
description: Enforce strict quantity/mass/financial conservation, append-only ALCOA+ audit trails, and exact non-float arithmetic.
disable-model-invocation: true
---

# Ledger and Mass Conservation

In manufacturing ERP/MOM ledgers, physical material and money cannot appear or vanish:
- Enforce conservation across every split, merge, transfer, rework, scrap, and reversal (`input == good + rework_wip + scrap + remaining`).
- Never overwrite closed periods or historical postings in place; post immutable reversal or `adjustment_of` entries (ALCOA+ attributable, contemporaneous, immutable).
- Use integer minor units or exact rationals—never IEEE-754 floating point—for financial amounts, stock quantities, and tolerance bounds.

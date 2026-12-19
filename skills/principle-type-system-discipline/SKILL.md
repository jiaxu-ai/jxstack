---
name: principle-type-system-discipline
description: Make illegal states unrepresentable, parse untrusted data at boundaries, and ban silent any or float money/quantities.
disable-model-invocation: true
---

# Type System Discipline

- Make illegal states unrepresentable using discriminated unions, branded IDs, strict schemas, and non-null database constraints.
- Parse and validate all external payloads (HTTP, ERP webhooks, CSV, OCR/VLM outputs) at the boundary into typed domain values.
- Never mask type errors with `any`, `@ts-ignore`, or silent type assertions; never store currency or exact industrial quantities in binary floating point.

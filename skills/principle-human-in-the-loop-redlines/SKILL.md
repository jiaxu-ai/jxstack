---
name: principle-human-in-the-loop-redlines
description: Never let AI models directly mutate irreversible factory, financial, quality, or CNC targets; keep no-AI manual flows 100% viable.
disable-model-invocation: true
---

# Human-in-the-Loop Redlines

- AI agents inherit the current operator's company and approved read-only role (never a global super-reader).
- Models may output structured `answer` / `need` / `deny` / `propose`, never directly write prices, customer promises, quality releases, formal work reports, payroll, payments, or CNC machine commands.
- Every confirmed proposal must be re-verified server-side inside a locked transaction.
- When AI is disabled, offline, or timed out, authorized humans must still complete 100% of the workflow on the same screen.

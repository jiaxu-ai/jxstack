---
name: principle-fix-root-causes
description: Trace every failure to the first point where the system went wrong; reject speculative belt-and-suspenders patches.
disable-model-invocation: true
---

# Fix Root Causes

Reproduce the failure and trace it to the first invariant violation before writing code.
- A defensive guard is a fix only when the state it catches is legitimately possible at that boundary.
- Every shipped line must trace directly to runtime evidence; revert speculative changes that evidence refutes.

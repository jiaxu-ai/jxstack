---
name: principle-make-operations-idempotent
description: Design writes, retries, outbox deliveries, and migrations to converge to the same end state under crashes and duplicate calls.
disable-model-invocation: true
---

# Make Operations Idempotent

Assume networks drop after the server commits and operators double-click or rescan barcodes.
- Require `idempotency_key` + `request_hash` on every mutating command: identical replay returns the original receipt; same key with different payload fails loud (`409`).
- Make outbox consumers, migrations, and sync scripts safely re-runnable with zero duplicate side effects.

---
name: principle-separate-before-serializing-shared-state
description: When concurrent actors touch the same DB row, file, worktree, or cache, eliminate the sharing first; serialize structurally only where a single shared writer is a real domain invariant.
disable-model-invocation: true
---

# Separate Before Serializing Shared State

Contention, deadlocks, and flaky parallel tests come from unnecessary sharing.

- **Separate first**: Give parallel Go tests isolated cloned DBs (`testdb.Open(t)`), give parallel agents separate worktrees and temp dirs (`$TMPDIR`), and shard independent work by tenant/entity/batch.
- **Serialize only true invariants**: When two actors genuinely contend on one real physical resource (inventory balance, sequence counter, SQLite workspace file), enforce strict single-writer ownership and deterministic lock order (`SELECT ... FOR UPDATE` in canonical key order, optimistic version check, or serialized ledger service).
- **Never patch races with sleeps**: Fix ownership or locking deterministically and prove it under `-race` or dual-connection concurrency tests.

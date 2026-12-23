---
name: principle-migrate-callers-then-delete-legacy-apis
description: When replacing an internal API, schema column, or transport contract, migrate all callers and delete the legacy path in one coordinated wave instead of keeping permanent compatibility shims.
disable-model-invocation: true
---

# Migrate Callers Then Delete Legacy APIs

Permanent dual-write paths and "temporary" compatibility shims confuse future agents (who copy the nearest old example) and silently cause ledger drift.

- **One wave for internal APIs**: Enumerate all callers across the repo (and sibling contracts), migrate them to the new shape, verify parity, and delete the legacy code in the same change or tightly chained stack.
- **Respect real external boundaries**: Only keep versioned compatibility for pinned external clients/ERP adapters with an explicit retirement condition (`[SCAFFOLDING-DEBT]` with `WHY` + `RETIRE_WHEN`).
- **Prove removal**: Verify with grep/build/contract tests that zero callers or dead stubs remain.

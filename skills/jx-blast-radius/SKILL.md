---
name: jx-blast-radius
description: Identify cross-schema, cross-repo, wire-format, or runtime breakage beyond a diff and prove the single safety fact by running real code. Use for /jx-blast-radius.
disable-model-invocation: true
---

# jx-blast-radius

Listing grep callers is not a blast-radius analysis. Find what breaks beyond grep and prove safety by running code.

## Confidence Ladder (Report Where You Stopped)

1. Claimed in prose *(worthless alone)*
2. Cited exact `file:line` or dependency source
3. Walked the failure path step-by-step
4. **Executed a real script/test** importing the real code and failing loud if wrong
5. **Reproduced on the running system** (DB, UI, worker, or bridge)

## Steps

1. Read the full diff, schema/contract deltas, and hidden side effects (triggers, RLS, JSON wire tags, cross-language parity, caches, build flags).
2. Identify **the one or two load-bearing facts** that make the change safe.
3. Look past grep: OpenAPI/SDK JSON fields, PostgreSQL triggers/views/grants, Python↔Rust↔C#↔TS shared fixtures, Electron IPC, feature flags, and downstream callers 2–3 hops away.
4. Write and execute a small proof test/script for each critical safety fact; paste verbatim output.
5. Hand back: **What changed**, **Load-bearing safety fact (with ladder level & proof)**, **Confirmed risks (`file:line`, likelihood, impact)**, **Cleared checks**, and **Cheapest pre-merge regression test**.

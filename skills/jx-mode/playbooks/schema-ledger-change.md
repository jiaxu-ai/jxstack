# Playbook: Schema & Ledger Change

Use for PostgreSQL DDL, baseline migrations, RLS roles, function manifests, composite tenant/entity FKs, or single-writer ledger services.

1. **Boundary & DAG pre-check**: Verify target domain ownership, allowed upstream edges, and zero cycles in the schema registry before editing SQL.
2. **Floor vs flex split** (`principle-db-floor-app-flex`): Keep tenant/entity composite FKs, idempotency + `request_hash`, uniqueness, range exclusions, and conservation checks in PostgreSQL. Keep plant-specific policies in versioned policy tables or compiled domain rules.
3. **Lock-order declaration**: For multi-table or multi-row writes, state the exact topological lock order and `ORDER BY id ASC FOR UPDATE`. Never hold a DB lock across network calls, model inference, or heavy simulation.
4. **Role & RLS enforcement**: Ensure non-owner app role (`NOBYPASSRLS`) passes read/write/column-grant matrices, views use `security_invoker = true`, and `SECURITY DEFINER` functions pin `search_path = pg_catalog`.
5. **Dual-connection concurrency & mutation proof** (`principle-mutation-proof-every-gate`): Add a real PostgreSQL race test (two parallel connections) AND verify a weakening mutation (dropped check/policy/trigger) fails the test suite.
6. **Run static & integration gates**: Run `jx-go-test-hygiene.mjs`, AST write-ownership/DAG checks, and `-race` DB tests on a disposable DB. Never touch production.
7. **Receipt**: Summarize schema/RLS diff, lock order, race test output, and mutation proof.

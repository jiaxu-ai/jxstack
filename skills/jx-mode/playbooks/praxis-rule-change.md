# Playbook: Praxis / Compiled Domain Rule Change

Use for single-source TypeScript domain models compiled into Go/SQL/SDK/AI contracts.

1. **Single source only**: Edit only the reviewed TS model/rule source (`model.ts`, `rule.ts`, `cases.mjs`). Never hand-edit generated Go, SQL, or manifest artifacts.
2. **Purity gate**: Run AST boundary checks verifying zero IO, clock, randomness, network, or external runtime imports in model files.
3. **Deterministic build & checksums**: Regenerate all targets and verify pinned SHA-256 checksums (`--check` must pass clean).
4. **Differential parity + independent expectations**: Run TS↔Go parity across boundary/edge grids AND independent business expectations including `changes` conservation (parity alone does not catch shared mapping bugs).
5. **Mutation self-test** (`principle-mutation-proof-every-gate`): Confirm a deliberate edit to generated Go fails checksum verification and a deliberate mapping bug fails independent expectations.
6. **Zero runtime Node.js on factory host**: Confirm generated Go compiles and runs standalone with `go test -race` and zero imports.
7. **Receipt**: Report pinned compiler SHA, parity case count, independent expectation pass, and mutation proof result.

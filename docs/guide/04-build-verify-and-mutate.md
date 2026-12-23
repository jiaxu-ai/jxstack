# 04 · Build, Verify & Mutate

"It compiles" and "mocks pass" prove nothing. `jxstack` enforces **real-surface runtime verification + mutation proof**.

## Core Verification Loop

1. **Bug fixes (`/jx-tdd`)**: Write the smallest behavioral regression test first, observe it failing for the **exact** defect, apply the minimal root-cause fix, and rerun with `-race` / real DB (`testdb.Open(t)`). Skip synthetic mock-heavy tests in favor of real integration repros.
2. **Project-local verification (`/jx-create-verify` & `/jx-maintain-verify`)**:
   - Generates `.agents/skills/verify-<app>/SKILL.md` + `features/README.md` with `Launch`, `Doctor`, `Drive`, `Evidence` (surviving teardown in `$TMPDIR`), and PID-safe `Cleanup`.
   - Every generated verification skill must be executed end-to-end once before handoff.
3. **Mandatory Mutation Proof (`principle-mutation-proof-every-gate`)**:
   - Every new lint, hygiene rule, RLS guard, compiled-rule assertion, or regression test must be seen **failing on a real deliberate break** before passing on the fixed version.
4. **Machine-Readable Proof Receipts (`jx-proof-receipt.mjs`)**:
   ```bash
   node tools/jxstack/jx-proof-receipt.mjs --template schema-ledger-change > "$TMPDIR/receipt.json"
   node tools/jxstack/jx-proof-receipt.mjs --verify "$TMPDIR/receipt.json"
   ```
   Fail-closed validation rejects author self-certification on high-impact playbooks, missing `mutation_proof`, missing `no_ai_fallback` on shop-floor features, and any `PASS` verdict with a `FAIL` gate.
5. **Pre-review hygiene (`/jx-no-comments`)**:
   - Spawns `jx-comment-auditor` to delete narration and dead code while preserving PostgreSQL `COMMENT ON`, compliance standards (AS9100D/ISO 286/NX UFUNC), and complete `[SCAFFOLDING-DEBT]` blocks.

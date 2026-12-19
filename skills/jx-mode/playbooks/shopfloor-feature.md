# Playbook: Shop-Floor Feature

Use for role-scoped ERP/MOM features (delivery, warehouse, shop floor, quality, finance, HR, workbench).

1. **Baseline non-regression**: Check the legacy feature baseline checklist; never silently drop existing operational capability without product-owner confirmation.
2. **Industrial redline audit**:
   - `principle-evidence-non-substitutability`: Oral observations, machine signals, work reports, and `quality.release` stay strictly separate.
   - `principle-help-first-anti-goodhart`: Exceptions route to support with non-resetting SLA; never wire unverified signals or pending NCRs to automatic pay deductions or fines.
   - `principle-human-in-the-loop-redlines`: AI proposes; authorized humans confirm; server re-verifies inside a locked transaction.
3. **Contract sync**: Update OpenAPI schema, generated SDK types, and single-writer Go service together in one wave. Keep frontend decoupled through typed transport/host bridge (no tokens in browser renderer).
4. **Runtime proof on real UI** (`principle-prove-it-works`): Drive the changed user journey via `verify-<app>` (or Playwright/HTTP + DB verification) and verify side effects in PostgreSQL.
5. **No-AI fallback proof**: Disable/mock-timeout AI endpoints and prove an authorized human completes 100% of the business workflow on the same page.
6. **Independent verification & hygiene**: Run `jx-hygiene.mjs`, unit/race tests, and `jx-comment-auditor` on the diff.
7. **Receipt**: Attach feature baseline ID, UI evidence pointers, DB side-effect verification, and no-AI fallback result.

# AGENTS.md

`jxstack` is a public, zero-dependency industrial AI engineering stack. Keep every skill concise, operational, and backed by executable checks.

## Rule-to-Enforcer Table

| Rule | Enforcer |
| --- | --- |
| Zero secrets, customer data, local paths, private IPs, symlinks, or build artifacts | `node checks/jx-hygiene.mjs --mode public` |
| Valid 4-harness plugin manifests, skill frontmatters, playbook index, and relative links | `node checks/jx-plugin-check.mjs` |
| Every `[SCAFFOLDING-DEBT]` tag declares both `WHY` and `RETIRE_WHEN` | `node checks/jx-scaffolding-debt.mjs` |
| Every check script has a mutation test proving it fails on real bad input | `node --test tests/*.test.mjs` |
| No external runtime npm dependencies in `checks/` | `package.json` (`dependencies` omitted) + `tests/jx-plugin-check.test.mjs` |

## Judgment Calls (Not Mechanically Checkable)

- Do not add a prose rule if a check, type, or test can enforce it instead; promote repeated mistakes via `/jx-correct`.
- Keep all examples fictional or generic industrial scenarios (`Company A / Factory B`), never customer-specific details.
- Verify everything locally with `npm run check` before committing or opening a PR.

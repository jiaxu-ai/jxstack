# jxstack

**Industrial Verification-First AI Engineering Stack** for precision manufacturing ERP/MOM/MES, CAD/CAM, desktop workbenches, and safety-critical industrial software.

Built by [Jiaxu AI](https://github.com/jiaxu-ai). Inspired by Lauren Tan (`@poteto`)'s Inverse Trust Pyramid and verification-first workflow (`pstack`), redesigned from the ground up for **irreversible ledgers, multi-entity boundaries, air-gapped factories, geometric kernels, and human-in-the-loop shop floors**.

---

## Core Thesis: 6-Layer Industrial Inverse Trust Pyramid

Trust code in strict descending order of mechanical reliability:

1. **L1 · Physical & Ledger Architecture**: Unrepresentable illegal states (relational DAG, composite tenant/entity FKs, RLS, append-only ledgers, single-source compiled rules, geometric kernels).
2. **L2 · Static Analysis, Hygiene & Ratchets**: Lint, types, AST ownership gates, public/private leak scanning, scaffolding-debt expiry checks, exact-count ratchets.
3. **L3a · Runtime Empirical & Mutation Proof**: Scripted real-surface driving (`verify-<app>` + feature maps), evidence surviving teardown, and mandatory mutation proof (*a check that has never failed on a broken variant proves nothing*).
4. **L3b · Formal, Simulation & Metamorphic Proof**: TLA+/Quint concurrency state machines, Lean 4 numerical/conservation proofs, `/jx-statechart` operator-readable Mermaid views, Deterministic Simulation Testing (DST), property/fuzz tests, and CAD/CAM geometric metamorphic relations.
5. **L4 · Minimal Prose & Progressive Skills**: Short root `AGENTS.md` with a Rule-to-Enforcer table, on-demand playbooks/principles, and blinded ablation pruning (`/jx-no-prose`).
6. **L5 · Independent Verification & Irreversible Human Gates**: Separate author vs. verifier agents, append-only TSV decision logs, cross-model audits, and explicit human approval for irreversible shop-floor, financial, quality-release, or production actions.

---

## What Ships in `jxstack`

- **4-Harness Single-Source Plugin**: Ready for **Antigravity**, **Cursor**, **Claude Code**, and **Codex** (`.antigravity-plugin/`, `.cursor-plugin/`, `.claude-plugin/`, `.codex-plugin/`, plus `docs/harness/*.md`).
- **`/jx-mode` Router & 12 Industrial Playbooks**: `schema-ledger-change`, `praxis-rule-change`, `shopfloor-feature`, `erp-connector-sync`, `cad-cam-geometry-change`, `studio-desktop-change`, `vision-model-or-workbench`, `public-oss-release`, `bug-fix-forensics`, `formal-proof-sync`, `harness-ablation-audit`, `stack-shipping-and-release`.
- **24 Leaf Principles** (`skills/principle-*/SKILL.md`): 14 core engineering principles + 10 industrial manufacturing iron laws (mass/ledger conservation, A11 evidence non-substitutability, Help-First anti-Goodhart, DB-floor/app-flex, epistemic honesty, mutation-proof gates, airgap/secrecy by default, scaffolding expiry, dual-sovereignty Clean Core, human-in-the-loop redlines).
- **11 Core Workflow & Proof Skills**: `/jx-create-verify`, `/jx-maintain-verify`, `/jx-create-formal`, `/jx-maintain-formal`, `/jx-statechart`, `/jx-correct`, `/jx-no-prose`, `/jx-blast-radius`, `/jx-show-me-your-work`, `/jx-benchmark-checklist`, `/jx-unslop`.
- **3 Specialized Agents**: `jx-worker`, `jx-verifier` (independent proof), `jx-comment-auditor` (industrial comment & debt auditor).
- **Zero-Dependency Executable Gates (`checks/`, Node >= 22)**:
  - `checks/jx-hygiene.mjs` — Public & private anti-leak scanner (secrets, keys, `.env`, local paths, private IPs, symlinks, custom denylists, exact ratchets).
  - `checks/jx-scaffolding-debt.mjs` — Enforces `[SCAFFOLDING-DEBT]` `WHY` + `RETIRE_WHEN` metadata and optional debt ceilings.
  - `checks/jx-proof-receipt.mjs` — Validates machine-readable `jx.proof_receipt.v1` verification receipts (fail-closed).
  - `checks/jx-go-test-hygiene.mjs` — Static Go industrial test & migration guard (raw `TRUNCATE`, missing `t.Parallel()`, premature `00002+` migrations, exact-count ratchet).
  - `checks/jx-plugin-check.mjs` — Validates manifests, skill frontmatters, playbook references, and internal links.
  - `checks/linters/` — Starter configs for `golangci-lint`, `Biome`, and `Ruff`.

---

## Quick Verification

```bash
npm run check
```

Run checks against any target repository:

```bash
# Private industrial repository hygiene scan (with optional ratchet file)
node checks/jx-hygiene.mjs --mode private --root /path/to/repo

# Public open-source repository strict leak scan
node checks/jx-hygiene.mjs --mode public --root /path/to/repo

# Scan AI scaffolding debt tags
node checks/jx-scaffolding-debt.mjs --root /path/to/repo

# Go test & pre-launch baseline migration hygiene check
node checks/jx-go-test-hygiene.mjs --root /path/to/repo/brain

# Validate a machine-readable proof receipt
node checks/jx-proof-receipt.mjs --verify path/to/jx-proof-receipt.json
```

See [docs/harness/](docs/harness/antigravity.md) for setup across Antigravity, Cursor, Claude Code, and Codex.

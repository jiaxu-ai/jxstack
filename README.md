# jxstack

**Industrial Verification-First AI Engineering Stack** for precision manufacturing ERP/MOM/MES, CAD/CAM, desktop workbenches, and safety-critical industrial software.

Built by [Jiaxu AI](https://github.com/jiaxu-ai). Inspired by Lauren Tan (`@poteto`)'s Inverse Trust Pyramid and verification-first workflow (`pstack`), redesigned from the ground up for **irreversible ledgers, multi-entity boundaries, air-gapped factories, geometric kernels, and human-in-the-loop shop floors**.

---

## Core Thesis: 6-Layer Industrial Inverse Trust Pyramid

Trust code in strict descending order of mechanical reliability:

1. **L1 · Physical & Ledger Architecture**: Unrepresentable illegal states (relational DAG, composite tenant/entity FKs, RLS, append-only ledgers, single-source compiled rules, geometric kernels).
2. **L2 · Static Analysis, Hygiene & Ratchets**: Lint, types, AST ownership gates, public/private leak scanning, scaffolding-debt expiry checks, exact-count ratchets.
3. **L3a · Runtime Empirical & Mutation Proof**: Scripted real-surface driving (`verify-<app>` + feature maps), evidence surviving teardown, and mandatory mutation proof (*a check that has never failed on a broken variant proves nothing*).
4. **L3b · Formal, Simulation & Metamorphic Proof**: TLA+/Quint concurrency state machines, Lean 4 numerical/conservation proofs, executable `jx-statechart` Mermaid/soundness compiler, Deterministic Simulation Testing (DST), property/fuzz tests, and CAD/CAM geometric metamorphic relations.
5. **L4 · Minimal Prose & Progressive Skills**: Short root `AGENTS.md` with a Rule-to-Enforcer table, on-demand playbooks/principles, and blinded ablation pruning (`/jx-no-prose`).
6. **L5 · Independent Verification & Irreversible Human Gates**: Separate author vs. verifier agents, append-only TSV decision logs, multi-model panels (`/jx-arena`, `/jx-swarm`, `/jx-interrogate`), and explicit human approval for irreversible shop-floor, financial, quality-release, or production actions.

---

## What Ships in `jxstack`

- **Multi-Harness Single-Source Plugin & Managed Installer**: Ready for **Antigravity / Orca**, **Pi**, **Cursor**, **Claude Code**, and **Codex** (`.antigravity-plugin/`, `.cursor-plugin/`, `.claude-plugin/`, `.codex-plugin/`, `docs/harness/*.md`, `scripts/jx-install.mjs`, and `scripts/jx-config.mjs`).
- **`/jx-mode` Router & 13 Industrial Playbooks**: `schema-ledger-change`, `praxis-rule-change`, `shopfloor-feature`, `erp-connector-sync`, `cad-cam-geometry-change`, `studio-desktop-change`, `vision-model-or-workbench`, `public-oss-release`, `bug-fix-forensics`, `formal-proof-sync`, `harness-ablation-audit`, `stack-shipping-and-release`, `opening-a-pr`.
- **28 Progressive Leaf Principles** (`skills/principle-*/SKILL.md`): 18 core engineering principles + 10 industrial manufacturing iron laws.
- **26 Core Workflow, Multi-Model, Context & Onboarding Skills**:
  - Onboarding & context: `/jx-help`, `/jx-setup`, `/jx-sharpen`, `/jx-reframe`, `/jx-recall`, `/jx-ketchup`, `/jx-customize`
  - Design & archaeology: `/jx-architect`, `/jx-why`, `/jx-blast-radius`, `/jx-tdd`
  - Verification & formal proof: `/jx-create-verify`, `/jx-maintain-verify`, `/jx-create-formal`, `/jx-maintain-formal`, `/jx-statechart` (with executable zero-dependency TLA+/Lean 4 compiler)
  - Multi-model orchestration: `/jx-arena`, `/jx-swarm`, `/jx-interrogate`
  - Hardening & learning: `/jx-no-comments`, `/jx-correct`, `/jx-no-prose`, `/jx-reflect`, `/jx-show-me-your-work`, `/jx-benchmark-checklist`, `/jx-unslop`
- **7-Chapter Field Guide**: [docs/guide/README.md](docs/guide/README.md).
- **3 Specialized Agents**: `jx-worker`, `jx-verifier`, `jx-comment-auditor`.
- **Zero-Dependency Executable Gates (`checks/`, Node >= 22) + Offline Vendoring (`scripts/jx-sync-checks.mjs`)**:
  - `checks/jx-hygiene.mjs`, `checks/jx-scaffolding-debt.mjs`, `checks/jx-proof-receipt.mjs`, `checks/jx-go-test-hygiene.mjs`, `checks/jx-plugin-check.mjs`, plus `skills/jx-statechart/scripts/jx-statechart.mjs`.

---

## Quick Install & Verification

```bash
# 1. Verify jxstack itself
npm run check

# 2. Install into canonical managed store (~/.local/share/jxstack) & auto-detected local harnesses
npm run install:local
npm run install:status

# (Optional) Contributors actively editing jxstack can live-link instead:
npm run install:link

# 3. Initialize per-role model & reasoning budget config (~/.config/jxstack/models.json)
npm run config:init

# 4. Vendor SHA-256-pinned zero-dependency checks into a target repository (offline CI ready)
node scripts/jx-sync-checks.mjs --dest /path/to/repo/tools/jxstack --checks jx-hygiene.mjs,jx-scaffolding-debt.mjs
node scripts/jx-sync-checks.mjs --verify /path/to/repo/tools/jxstack
```

New to `jxstack`? Read the [Field Guide](docs/guide/README.md), see [docs/harness/](docs/harness/pi-orca.md), or ask `/jx-help`.

---
name: jx-mode
description: Industrial verification-first engineering mode for precision manufacturing ERP/MOM, CAD/CAM, desktop workbenches, and safety-critical software (Jiaxu stack). Routes tasks to 13 playbooks, 28 progressive leaf principles, empirical/mutation/formal proof, and independent verification. Use for /jx-mode, /jxstack, or engineering work in repositories adopting jxstack.
---

# jx-mode

Resolve bundled sibling skills (`../<name>/SKILL.md`), harness guides (`../../docs/harness/<tool>.md`), agents (`../../agents/<name>.md`), and checks (`../../checks/<script>.mjs`) from the **canonical `jxstack` repository root** (follow symlinks on this `SKILL.md`, or use `~/.jxstack` created by `scripts/jx-install.mjs`). Check `../../docs/harness/<tool>.md` once per session if tool names differ.

## Non-Negotiables

- **Goal first**: Restate the user's goal and the smallest verified change that satisfies it. Open every subagent brief, PR `## Why`, and final report with the goal.
- **Worker bootstrap**: Every spawned subagent brief starts with `Read <abs-path-to-jx-mode>/worker.md before anything else.` plus the goal, exact scope, and required proof surface.
- **Shape before code**: Before editing across a module, schema, IPC, or repo boundary, run `/jx-architect` (name data shapes, single-writer ownership, lock order, and invariants first). Before altering legacy constraints, run `/jx-why`.
- **Principle citations**: Read the leaf `../principle-<name>/SKILL.md` in full before applying a principle. In the final reply, cite only principles you actually read and name the exact decision each changed.
- **Proof beats prose**: "It compiles" or "looks right" is never completion. Produce verifiable evidence on the real target surface (command outputs, DB state, screenshots, receipts, or counterexamples). Never hand the user a check you could run yourself.
- **Mutation proof**: Every new gate, lint, RLS rule, invariant, or regression test must be seen failing on a real broken variant before passing.
- **Pre-review hygiene**: Run `/jx-no-comments` before review, `/jx-interrogate` on high-impact or contested diffs, `/jx-unslop` on reports/PRs, and `playbooks/opening-a-pr.md` before opening any PR.
- **Irreversible redlines — ALWAYS PAUSE**: Production deploys or hotfixes, force-push to shared branches, schema baseline freeze/lock, irreversible data deletion, financial posting / customer commitment / quality release / CNC machine execution, or sending external customer messages.
- **Scaffolding discipline**: Distinguish deterministic contracts (hardened permanently) from temporary AI scaffolding (must carry `[SCAFFOLDING-DEBT]` with `WHY:` and `RETIRE_WHEN:`).
- **Fresh subagents & independent verification**: Prefer fresh subagents for retries and reviews. For high-impact changes (ledger, RLS, compiled rules, geometry, release), an agent that did not write the code must run verification and sign `jx-proof-receipt.json`.
- **Candor over sycophancy**: Push back when a design breaks an invariant, creates dual-write debt, or adds unverified scope.

## Playbooks

Match the task to one playbook in `playbooks/<name>.md` and load its checklist into your step tracker before editing code:

1. `schema-ledger-change` — PG DDL, migrations, RLS roles, function manifests, single-writer ledger services.
2. `praxis-rule-change` — Single-source TS domain models, rule compiler, TS→Go parity and checksums.
3. `shopfloor-feature` — Role-scoped ERP/MOM business features, UI pages, SDK contracts, no-AI fallback.
4. `erp-connector-sync` — External ERP adapters (SAP/Yonyou/Kingdee), Writeback vs Side-Effect Outbox.
5. `cad-cam-geometry-change` — 2D/3D drawing verification, OCCT, Dexel, CAM toolpaths, NX Bridge, VLM heuristics.
6. `studio-desktop-change` — Electron/desktop workbench, host bridge security, pinned runtime packages, installers.
7. `vision-model-or-workbench` — Engineering drawing annotation workbench, OBB/OCR datasets, SQLite recovery.
8. `public-oss-release` — Public open-source repos, strict leak prevention, synthetic/fictional data hygiene.
9. `bug-fix-forensics` — Root-cause debugging: live repro, binary search, failing-test-first commit, `/jx-correct`.
10. `formal-proof-sync` — TLA+/Quint/Lean 4/DST formal modeling, mutation proof, `/jx-statechart`, `sync_commit`.
11. `harness-ablation-audit` — Model-upgrade ablation of `[SCAFFOLDING-DEBT]` and `/jx-no-prose` pruning.
12. `stack-shipping-and-release` — Independent verifier stack landing, `patch-id` verification, offline air-gapped release prep.
13. `opening-a-pr` — Closing playbook for every change: small verifiable commits, hygiene/comment audit, ≤40-line briefing, ready PR.

## Principles Index (Read Leaf File Before Citing)

**Core Engineering (18)**
- `principle-laziness-protocol` — Bias toward deletion and the smallest verified change; reject speculative abstractions.
- `principle-foundational-thinking` — Choose data structures, ownership, and concurrency boundaries before writing logic.
- `principle-model-the-domain` — Encode state machines, registries, and contracts instead of scattered conditionals.
- `principle-type-system-discipline` — Make illegal states unrepresentable; parse at boundaries; ban silent `any` / float money.
- `principle-boundary-discipline` — Validate strictly at system/company/process boundaries; keep core domain logic pure.
- `principle-make-operations-idempotent` — Every command, retry, outbox event, and migration converges on the same end state.
- `principle-separate-before-serializing-shared-state` — Eliminate shared mutable state first; serialize structurally only where a single writer is a real invariant.
- `principle-migrate-callers-then-delete-legacy-apis` — Migrate callers and delete legacy internal APIs in one wave instead of leaving permanent shims.
- `principle-subtract-before-you-add` — Delete dead paths, legacy projections, and obsolete scaffolding before adding new code.
- `principle-prove-it-works` — Verify on the real runtime artifact and inspect side effects; never trust proxies.
- `principle-fix-root-causes` — Trace to the first point of failure; no speculative defensive patches.
- `principle-attack-the-premise` — After two failed fixes sharing one assumption, test the assumption directly.
- `principle-sequence-verifiable-units` — Land small ordered commits where each unit ends in a green check (failing test before fix).
- `principle-test-behavior-not-implementation` — Assert observable contracts and invariants, not private internals.
- `principle-explain-the-number` — Vet every benchmark or eval metric via `/jx-benchmark-checklist` before trusting it.
- `principle-build-the-lever` — Turn repeatable manual checks into committed scripts any reviewer or agent can rerun.
- `principle-guard-the-context-window` — Delegate bulky scans/logs to subagents or scripts; keep main thread focused on decisions and evidence.
- `principle-encode-lessons-in-structure` — Second repeat of an instruction becomes a type, lint, ratchet, or test via `/jx-correct`.

**Industrial Iron Laws (10)**
- `principle-ledger-and-mass-conservation` — Input = good + rework-WIP + scrap + remaining; append-only ALCOA+ audit trail; exact arithmetic.
- `principle-evidence-non-substitutability` — Oral observations, machine signals, work reports, and quality releases are physically separate and never interchangeable.
- `principle-human-in-the-loop-redlines` — Models never directly post money, promises, quality releases, payroll, or CNC commands; human no-AI workflow stays 100% functional.
- `principle-help-first-anti-goodhart` — Support routing and non-resetting SLA come first; never auto-fine from unverified signals; cross-audit against downstream hard metrics.
- `principle-db-floor-app-flex` — Database enforces tenant/entity isolation, idempotency, uniqueness, and conservation floors; app/Praxis handles policy and soft guidance.
- `principle-epistemic-honesty` — Distinguish true zero, unmeasured, and unauthorized; emit exact rational intervals when evidence is incomplete.
- `principle-mutation-proof-every-gate` — Every new gate or proof must fail on a deliberate broken variant before being trusted.
- `principle-airgap-and-secrecy-by-default` — Zero cloud leakage, zero local/private paths in public repos, SHA-256 pinned offline artifacts, zero factory Node.js runtime assumptions.
- `principle-scaffolding-has-an-expiry` — Deterministic contracts harden forever; temporary AI scaffolding carries `[SCAFFOLDING-DEBT]` (`WHY` + `RETIRE_WHEN`) and retires on model ablation.
- `principle-dual-sovereignty-clean-core` — Never direct-connect external ERP DBs; separate Writeback vs Side-Effect; register semantic metadata for all custom extension fields.

## Companion Skills

- Onboarding, context & setup: `/jx-help`, `/jx-setup`, `/jx-sharpen`, `/jx-reframe`, `/jx-recall`, `/jx-ketchup`, `/jx-customize`
- Design & archaeology: `/jx-architect`, `/jx-why`, `/jx-blast-radius`, `/jx-tdd`
- Runtime verification: `/jx-create-verify`, `/jx-maintain-verify`
- Formal proof: `/jx-create-formal`, `/jx-maintain-formal`, `/jx-statechart`
- Multi-model orchestration: `/jx-arena`, `/jx-swarm`, `/jx-interrogate`
- Hardening, audit & learning: `/jx-no-comments`, `/jx-correct`, `/jx-no-prose`, `/jx-reflect`, `/jx-show-me-your-work`, `/jx-benchmark-checklist`, `/jx-unslop`
- Field guide: `../../docs/guide/README.md`
- Specialized agents: `../../agents/jx-worker.md`, `../../agents/jx-verifier.md`, `../../agents/jx-comment-auditor.md`

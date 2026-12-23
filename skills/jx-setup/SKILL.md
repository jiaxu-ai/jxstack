---
name: jx-setup
description: Configure jxstack per-role models, reasoning budget (large/medium/small), and local harness installation, and offer project-local verify/formal skills. Use for /jx-setup or configuring jxstack models and budget.
---

# jx-setup

Configure `jxstack` per-role model choices and reasoning budget cleanly across harnesses using `~/.config/jxstack/models.json` (plus optional Cursor/Claude rule mirrors).

## Steps

### 1. Detect Available Models & Harnesses

- Enumerate the model identifiers actually available to subagent calls in the active harness (never write unconfirmed model slugs; `inherit-parent` is always valid).
- Run `node ~/.jxstack/scripts/jx-install.mjs --status` to check local harness linkage.

### 2. Inspect Existing Config

Read `~/.config/jxstack/models.json` if present via:
```bash
node ~/.jxstack/scripts/jx-config.mjs --show
```

### 3. Pick Reasoning Budget & Roles

Ask the user for their preferred budget (prefer structured choice UI when available):
- `large` — top reasoning (`xhigh` / `pro`) for workers, verifiers, and cross-model panels
- `medium` — balanced (`high`) for routine industrial tasks, `xhigh` reserved for high-impact verifiers
- `small` — economical (`medium` / `inherit-parent`) for fast local runs

Confirm per-role mapping (all default to `inherit-parent` until overridden so air-gapped or single-model setups work out of the box):
- `worker` — implementation subagents (`jx-worker`)
- `verifier` — independent runtime/formal verifier (`jx-verifier`)
- `arena_runners` — list of 2–3 models for `/jx-arena`
- `arena_judge_pool` — cross-vendor preference list for `/jx-arena` judging
- `interrogate_reviewers` — list of adversarial models for `/jx-interrogate`
- `swarm_workers` — default model for `/jx-swarm` slices

### 4. Write Canonical Config & Optional Harness Mirrors

```bash
node ~/.jxstack/scripts/jx-config.mjs --init --budget <large|medium|small> [--sync-rules]
```

Or pass `--set role=value` (repeatable) to override individual roles idempotently. Passing `--sync-rules` mirrors the config to `~/.cursor/rules/jxstack-models.mdc` and `~/.claude/rules/jxstack-models.md` when those harness directories exist—never writes role pins into project `AGENTS.md` or `CLAUDE.md`.

### 5. Offer Project-Local Verification Skills (Once Each)

Check the active repository for:
1. `.agents/skills/verify-*/SKILL.md` — if absent, offer once to run `/jx-create-verify`.
2. `.agents/skills/formal-*/SKILL.md` — if absent and the repo holds ledgers, concurrency state machines, or geometric/numerical invariants, offer once to run `/jx-create-formal`.

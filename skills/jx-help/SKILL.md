---
name: jx-help
description: Interactive onboarding guide for jxstack. Answers setup, playbook, skill, and principle questions, checks local installation state, and hands back a ready-to-run prompt without spending tokens starting the task. Use for /jx-help.
disable-model-invocation: true
---

# jx-help

Answer the operator's question about `jxstack`, give one concrete example prompt, and link the authoritative guide or skill file. Do **not** start executing a coding task when the user only asked for help.

If the user explicitly asks to perform engineering work (e.g. "use jxstack to fix this ledger race"), switch immediately to [`../jx-mode/SKILL.md`](../jx-mode/SKILL.md).

## 1. Check Relevant Local State (Read-Only)

Check only what affects the user's question:
- `~/.jxstack` and `~/.config/jxstack/models.json` — whether `jxstack` is installed locally (`node scripts/jx-install.mjs --status`) and configured (`/jx-setup`).
- `.agents/skills/verify-*/SKILL.md` — whether the current repo has a scripted runtime verifier (`/jx-create-verify`).
- `.agents/skills/formal-*/SKILL.md` — whether the current repo has formal proofs (`/jx-create-formal`).
- `tools/jxstack/manifest.json` — whether offline vendored checks & ratchets are wired in this repo.

## 2. Quick Skill Picker

| Need | Skill / Guide |
| --- | --- |
| Default entry for any non-trivial industrial task | [`/jx-mode`](../jx-mode/SKILL.md) + [Guide 02](../../docs/guide/02-jx-mode-and-playbooks.md) |
| Install locally or configure per-role models & budget | [`/jx-setup`](../jx-setup/SKILL.md) + [Guide 01](../../docs/guide/01-setup-and-install.md) |
| Deepen an ambiguous prompt before starting | [`/jx-sharpen`](../jx-sharpen/SKILL.md) |
| Find exact domain & neighboring-field terminology | [`/jx-reframe`](../jx-reframe/SKILL.md) |
| Reconstruct recent context across git, PRs, and chats | [`/jx-recall`](../jx-recall/SKILL.md) |
| Plain-language catch-up + decidable human approvals | [`/jx-ketchup`](../jx-ketchup/SKILL.md) |
| Reconstruct why existing code/rules were built this way | [`/jx-why`](../jx-why/SKILL.md) |
| Design types, single-writer state, and boundaries first | [`/jx-architect`](../jx-architect/SKILL.md) |
| Find hidden breakage outside a small diff | [`/jx-blast-radius`](../jx-blast-radius/SKILL.md) |
| Compete N parallel candidates and graft the best design | [`/jx-arena`](../jx-arena/SKILL.md) |
| Fan out N parallel workers across slices or races | [`/jx-swarm`](../jx-swarm/SKILL.md) |
| Multi-model adversarial review (run-proven bugs only) | [`/jx-interrogate`](../jx-interrogate/SKILL.md) |
| Failing-test-first bug fix (no brittle mock tests) | [`/jx-tdd`](../jx-tdd/SKILL.md) |
| Create or sync a project `verify-<app>` skill | [`/jx-create-verify`](../jx-create-verify/SKILL.md) / [`/jx-maintain-verify`](../jx-maintain-verify/SKILL.md) |
| Create, sync, or visualize TLA+/Lean 4 formal proofs | [`/jx-create-formal`](../jx-create-formal/SKILL.md) / [`/jx-maintain-formal`](../jx-maintain-formal/SKILL.md) / [`/jx-statechart`](../jx-statechart/SKILL.md) |
| Strip narration comments & encode constraint comments | [`/jx-no-comments`](../jx-no-comments/SKILL.md) |
| Promote repeated agent mistakes into checks/ratchets | [`/jx-correct`](../jx-correct/SKILL.md) |
| Audit markdown bloat & `[SCAFFOLDING-DEBT]` via ablation | [`/jx-no-prose`](../jx-no-prose/SKILL.md) |
| Vet latency, throughput, or eval metrics | [`/jx-benchmark-checklist`](../jx-benchmark-checklist/SKILL.md) |
| Keep an append-only TSV decision log | [`/jx-show-me-your-work`](../jx-show-me-your-work/SKILL.md) |
| Strip AI tells from reports and PRs | [`/jx-unslop`](../jx-unslop/SKILL.md) |
| Capture session lessons into skill or check upgrades | [`/jx-reflect`](../jx-reflect/SKILL.md) |
| Draft a team/personal `-mode` overlay on `jxstack` | [`/jx-customize`](../jx-customize/SKILL.md) |

## 3. Reply Format

Lead with the direct answer, show at most one concrete ready-to-paste prompt in a code block, and link the relevant chapter under `docs/guide/`. Keep it concise unless the user asked for the complete map.

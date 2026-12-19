---
name: jx-show-me-your-work
description: Maintain an append-only TSV decision trail for long-running or multi-phase industrial tasks, audited against the execution transcript by a cross-vendor reviewer. Use for /jx-show-me-your-work.
disable-model-invocation: true
---

# jx-show-me-your-work

Keep one canonical append-only TSV log (`decisions.tsv` or `.audit/<slug>.tsv`, gitignored by default unless reviewers need the committed trail).

## Format

Use `scripts/log.sh <logfile> <phase> <decision> <why> <evidence> <result>`. Columns:
- `ts`: UTC ISO-8601 timestamp
- `phase`: phase/workstream (`start` marks a new agent run)
- `decision`: single-line concrete action or fork chosen
- `why`: plain-language rationale
- `evidence`: pointer only (commit SHA, PR #, `file:line`, receipt/artifact path)—never prose
- `result`: `tests green`, `reverted`, `mutation caught`, `INCONCLUSIVE`, `open`

## Rules

1. **Append-only**: Never edit or delete prior rows; supersede wrong calls with a new row.
2. **Log checkpoints, not noise**: Forks, completed units with proof, pivots/reverts, blockers, gate fixes.
3. **Transcript self-audit**: Before finishing, verify every row maps to an actual action and every evidence path resolves.
4. **Cross-model audit**: Spawn an independent reviewer (prefer another vendor model) to scan the TSV + transcript for weak evidence, skipped verification, or risky shortcuts, and close your final reply with an `Attention (reviewed by <model>)` section.

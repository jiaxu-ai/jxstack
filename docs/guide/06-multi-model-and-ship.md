# 06 · Multi-Model Panels & Stack Shipping

When a change is high-impact or spans multiple PRs, single-agent self-review is insufficient.

## Multi-Model & Parallel Primitives

| Skill | Pattern | Key Guardrail |
| --- | --- | --- |
| `/jx-arena` | N parallel candidates on one brief → cross-vendor judge → manual graft → verify | Isolated worktree per candidate; rubric defined before fan-out |
| `/jx-swarm` | N parallel workers across disjoint slices or declared race (`first-pass` / `rank-all` / `best-of`) | Missing SHAs or methods drop the result and respawn once; gaps never count as `PASS` |
| `/jx-interrogate` | Adversarial reviewers try to break a diff or design | **Only findings proven by running code survive**; speculation and style nits are dropped |

Configure per-role models once with `/jx-setup` (`~/.config/jxstack/models.json`). When running in an air-gapped or single-vendor environment, `jxstack` degrades gracefully and records `single-vendor-review` explicitly in the receipt rather than faking diversity.

## Opening & Landing PR Stacks

1. **Opening (`playbooks/opening-a-pr.md`)**: Small green commits off `main`, hygiene + `/jx-no-comments`, conventional title, ≤40-line briefing (`Why`, `What changed`, `Scope`, `Tradeoffs`, `Blast Radius`, `Verification`), open ready (never draft).
2. **Independent verification (`playbooks/stack-shipping-and-release.md`)**: Fresh `jx-verifier` (never the author) signs `jx-proof-receipt.json` per PR.
3. **Contiguous bottom-up landing**: Re-check `git patch-id` after rebases, merge strictly bottom-up, confirm merged state with `gh pr view`, and stop at the first unverified or failing PR.
4. **Air-gapped production release**: Always pause for explicit human approval after off-host backup verification, `SHA256SUMS` pinning, rollback readiness, and `/healthz` smoke plan.

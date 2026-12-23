---
name: jx-recall
description: Reconstruct recent working context across git history, open PRs/issues, decision TSVs, and active-workspace transcripts into a tight current-state brief before starting or resuming work. Use for /jx-recall.
disable-model-invocation: true
---

# jx-recall

Rebuild the operator's working context before starting or resuming work, combining **live repo state** and **shared record** (git, PRs, issues, decision logs, transcripts) into one compact brief.

## Steps

1. **Pin scope explicitly**: Confirm time window (default: last 7 days), named topic/subsystem, and workspace (active repository/workspace only—never read unrelated project transcripts without permission).
2. **Sweep live state & shared record in parallel**:
   - Git branches, recent commits, reverts, stashes, and working-tree status (`git status`, `git log --since=...`).
   - Open PRs, review threads, and linked issues (`gh pr list`, `gh issue list` when available; note if offline).
   - Committed decision trails (`show-me-your-work` TSVs, `jx-proof-receipt.json`, `docs/` baseline checklists).
   - Active-workspace session transcripts (delegate bulky scanning to a subagent; never inline raw logs into the main thread per `principle-guard-the-context-window`).
3. **Verify claims against live code**: Confirm whether remembered fixes actually landed, were reverted, or remain uncommitted.

## Output Contract

Keep the brief tight and unslopped (`/jx-unslop`):
- **Capsule** (≤ 5 bullets): What this work is and where it stands now.
- **Threads** (one line each with exact status tag): `[merged #N]`, `[open PR #N]`, `[in flight <branch>]`, `[verified, uncommitted]`, `[reverted #N]`, or `[planned, not started]`.
- **Recurring Problems** (≤ 5): Symptoms, failed fixes, or reverts so the next attempt does not repeat dead ends.
- **Next Move**: The single highest-leverage concrete action.

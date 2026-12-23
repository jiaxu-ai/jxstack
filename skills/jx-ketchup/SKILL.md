---
name: jx-ketchup
description: Catch the operator up in plain human language on what changed since their last message, highlighting every pending decision or irreversible industrial redline so each can be decided from the reply alone. Use for /jx-ketchup.
disable-model-invocation: true
---

# jx-ketchup

Give a plain-language catch-up on everything that changed since the operator's last message, and make every pending human decision immediately decidable from this reply alone. Keep this turn **read-only**—do not edit files, run deploys, or kick off jobs.

## Rules

- **Plain human language**: Short declarative sentences, minimal jargon. Say what changed for the user or factory, not internal plumbing. Omit commit hashes, raw paths, and command flags unless required to decide.
- **Spend words on decisions, not backstory**: Keep the "what changed" summary crisp (under ~120 words excluding visuals); never drop or compress pending action items.
- **Real state only**: Check actual PR/CI/subagent states before reporting. Never mark work "done" while it still awaits human sign-off or failed a check.
- **Industrial redlines first**: Surface irreversible approvals first (production deploy, baseline lock, financial posting, quality release, external ERP writeback, data deletion, force-push).

## Structure

1. **Opening line**: State immediately what waits on the operator (or that nothing does).
2. **What changed**: Small visual/Mermaid diagram (≤ 6 boxes) if structure/options are clearer visually, followed by one plain bullet per requested outcome (`done`, `running`, `failed`, or `unverified`).
3. **Pending decisions (self-contained)**: For each decision only the human can make:
   - The exact call needed (`approve`, `merge`, `pick option A/B`, `abort`) + your recommendation first.
   - What changes for users/shop floor.
   - Evidence backing the recommendation.
   - Concrete risk (even when low) and cost of waiting if time-sensitive.
4. **Next autonomous work**: One line naming what you can continue on your own once approved (or immediately).

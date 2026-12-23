# 02 · `/jx-mode` & Playbooks

`/jx-mode` is the single auto-discoverable entry point of `jxstack`. Start every non-trivial engineering task with your goal and a verifiable bar—not a hand-picked list of slash commands.

## How `/jx-mode` Runs

1. **Goal & smallest verified change**: Restates the goal and picks one matching playbook from `skills/jx-mode/playbooks/`.
2. **Checklist loaded first**: Copies the playbook steps into the harness's step tracker before editing code.
3. **Progressive leaf principles**: Reads only the `principle-*.md` files triggered by real decisions and cites the exact choice each changed.
4. **Worker contract (`worker.md`)**: Every spawned subagent opens with `Read <jxstack>/skills/jx-mode/worker.md before anything else.` so worker agents inherit scope discipline, no-leak rules, mutation proof, and PR briefing rules.
5. **Closing step (`opening-a-pr.md`)**: Every change playbook finishes with hygiene checks, `/jx-no-comments`, a ≤40-line briefing, and a ready PR.

## The 13 Industrial Playbooks

- **Core systems**: `schema-ledger-change`, `praxis-rule-change`, `shopfloor-feature`, `erp-connector-sync`
- **Geometry, desktop & vision**: `cad-cam-geometry-change`, `studio-desktop-change`, `vision-model-or-workbench`
- **Release & governance**: `public-oss-release`, `stack-shipping-and-release`, `opening-a-pr`
- **Debugging, proof & pruning**: `bug-fix-forensics`, `formal-proof-sync`, `harness-ablation-audit`

## Irreversible Redlines (Always Pause)

Even in autonomous runs, agents **must pause for explicit human approval** before: production deploys/hotfixes, force-pushing shared branches, schema baseline freezes, irreversible data deletion, financial posting, quality release, customer commitments, CNC machine execution, or external customer messages.

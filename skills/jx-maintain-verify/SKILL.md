---
name: jx-maintain-verify
description: Audit a project's verify-<app> skill and feature map against current code, fix drift in the skill only, and report real product regressions without hiding them. Use for /jx-maintain-verify.
disable-model-invocation: true
---

# jx-maintain-verify

Keep `verify-<app>` honest as the product evolves. Never edit product code during this pass.

1. **Locate** `.agents/skills/verify-*/SKILL.md` (or `.cursor`/`.claude` equivalents) and all `features/*.md`.
2. **Parallel source audit**: Check each feature entry against current routes, selectors, API contracts, and seed commands.
3. **Live execution pass**: Run Launch → Doctor → every mapped feature → Cleanup.
4. **Classify strictly**:
   - `clean`: All mapped features run and pass with durable evidence.
   - `changed`: Only verification docs/helpers drifted; open a focused PR updating only the verify skill directory and re-run to prove green.
   - `regression`: Real product behavior broke—do NOT weaken the feature map; report exact failing steps, evidence paths, and suspected commit.
   - `blocked`: Environment/dependency blocker; state exact cause.

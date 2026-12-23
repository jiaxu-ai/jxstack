---
name: jx-sharpen
description: Make an engineering task prompt deeper (not bigger) before executing: surface missing expert checks, rawest evidence, concrete methods, and an outside proof oracle, then return the rewritten prompt without doing the task. Use for /jx-sharpen.
disable-model-invocation: true
---

# jx-sharpen

Produce a **deeper**, more rigorous version of the user's task prompt—not broader scope. Return the rewritten prompt and stop; do **not** start implementing the task.

## Before Rewriting, Answer Four Questions

1. **Missing expert rigor**: What would a seasoned precision-manufacturing / systems engineer check or protect here that the original prompt did not ask for (invariants, conservation, failure modes, rollback, no-AI fallback)?
2. **Rawest source material**: What primary artifact should the agent start from instead of summaries (DDL migrations, real PostgreSQL state, OpenAPI/wire schemas, git history, CAD/STEP geometry, raw telemetry)?
3. **Specific methods & tools**: Which exact techniques, checks, or harnesses fit (Go `-race` + `testdb`, TLA+/Lean 4 + `jx-statechart`, metamorphic geometry test, ratchet check, `/jx-blast-radius`)?
4. **Outside proof oracle**: What independent, observable check—other than the agent's opinion—will prove the outcome is right?

## Rewrite Rules

- Rewrite the user's prompt cleanly around those four answers.
- Instruct the agent to **prototype or test** any technical fork an experiment can settle and recommend based on observed output.
- Leave product, safety-policy, or preference choices that no experiment can settle explicitly for the human operator.

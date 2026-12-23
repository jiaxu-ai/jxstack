---
name: jx-why
description: Reconstruct why code, a schema rule, or a factory workflow was built a specific way from git history, PRs, and decision docs rather than guessing from code alone. Use for /jx-why.
disable-model-invocation: true
---

# jx-why

Answer from the **historical record**, not guesswork from current source code. Industrial codebases encode hard-won factory constraints that look arbitrary until you read their origin.

## Sources to Check (In Order)

1. **Git history**: `git log -S` / `git log -L` / `git blame` for the commit that introduced the behavior and every subsequent modification or revert.
2. **PR & issue record**: `gh pr list --search` / `gh issue view` / commit bodies and review comments when accessible.
3. **Architecture & decision docs**: Repo ADRs, `docs/方案/`, baseline comparison matrices, and rule-to-enforcer ledgers.

## Output Rules

- **Cite directly**: Quote or reference exact commit SHAs, PR/issue numbers, and doc sections.
- **Label inferences clearly**: Separate what the record explicitly states (`recorded`) from your own deduction (`inferred`).
- **State what is missing**: Explicitly name gaps where the record is silent—never fabricate rationale.
- **Guardrail**: Do not remove or "simplify" an unexplained constraint on a safety, ledger, or customer-baseline path until its origin is verified or approved by the owner.

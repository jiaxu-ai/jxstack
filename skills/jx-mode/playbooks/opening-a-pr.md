# Playbook: Opening a PR

Invoked at the end of every change playbook before opening or updating a pull request.

1. **Clean branch & verifiable commits**: Work from a dedicated branch or worktree off `main` with zero unrelated changes. Organize history into small, ordered commits where each unit passes its checks (`principle-sequence-verifiable-units`).
2. **Pre-PR hygiene & comment pass**: Run the repository's hygiene, scaffolding-debt, lint, and test gates locally; run `/jx-no-comments` on the diff before review and `/jx-interrogate` on high-impact changes.
3. **Conventional title**: `type(scope): subject`, naming the real symbol, schema, or contract carrying the change.
4. **Concise briefing body (≤ 40 lines)**: Include these `##` headings in order, dropping empty ones:
   - `## Why` — user/factory goal, issue link (`Closes #...`), and legacy baseline item IDs (e.g. `W5`) when applicable.
   - `## What changed` — key behavior, schema, or contract changes.
   - `## Scope` — exact modules/repos touched and explicit non-goals.
   - `## Tradeoffs` — rejected alternatives a reviewer would otherwise ask about.
   - `## Blast Radius` — cross-schema, cross-repo, wire-format, or runtime impact (from `/jx-blast-radius`).
   - `## Verification` — exact commands executed, verbatim pass counts, mutation proof, and link to `jx-proof-receipt.json` or decision TSV (put bulky logs in a linked file or PR comment, never inline).
5. **Open ready, never draft**: Open the PR ready for review (`gh pr create` without `--draft`) once checks are green; never silently force-push shared branches or self-certify high-impact changes.

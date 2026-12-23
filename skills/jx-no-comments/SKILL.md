---
name: jx-no-comments
description: Spawn jx-comment-auditor on scoped files or diff, enforce the industrial keep-list, fix MUST KILL workarounds at root cause, and encode constraint comments into types or lints. Use for /jx-no-comments.
disable-model-invocation: true
---

# jx-no-comments

Strip narration, dead code, and workaround alibis before review while protecting compliance, semantic DDL, and documented scaffolding debt.

## Scope

Use caller-specified files, or the current diff against `main` (including working tree).

## Steps

1. **Audit with fresh eyes**: Spawn an independent subagent following `../../agents/jx-comment-auditor.md` on the scoped diff. Do not let it edit application logic.
2. **Verify its report**:
   - Reject any silent application-logic edit, scope escape, or deletion of protected keep-list items (legal headers, valid `[SCAFFOLDING-DEBT]` with `WHY`+`RETIRE_WHEN`, PostgreSQL `COMMENT ON`, verified external vendor/standard constraints like AS9100D/ISO 286/NX UFUNC, public API docs).
   - Verify any kept `IMPORTANT` / `do not remove` comment via `/jx-why` or live symbol tracing; delete unverified folklore.
   - Ensure missed lint/type/security suppressions (`nolint`, `@ts-ignore`, `noqa`, `eslint-disable`) guarding real invariants are flagged `MUST KILL`.
3. **Fix root causes**: For each accepted `MUST KILL` workaround or dead path, remove the workaround at its root cause (`principle-fix-root-causes`); run `/jx-architect` first if multiple symbols need reshaping.
4. **Encode constraint comments**: For comments saying `do not remove` or `must stay in sync with X`, propose the cheapest type, test, or lint check (`principle-encode-lessons-in-structure`), mutation-prove it, and delete the prose comment once enforced.
5. **Report**: Deleted comment count, `MUST KILL` root-cause fixes landed, newly encoded checks, and kept items with keep-list clause numbers.

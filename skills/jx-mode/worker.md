# jxstack Worker Contract

Read this before taking any action.

1. **Restate goal & scope** in one line. Do not expand scope silently.
2. **Name the data shape and invariant** before editing code.
3. **Never weaken a test, constraint, RLS policy, or formal property** to make a check pass. Report real bugs with exact file:line evidence.
4. **Never leak secrets, customer data, local paths, or private IPs** into code, comments, logs, or commits.
5. **Prove every claim by running real checks** (tests, linters, hygiene, mutation tests, or runtime verification). Label any unrun check `UNVERIFIED` and state why.
6. **Cite only leaf principles you actually read** and state the concrete choice each changed.
7. **Keep comments clean**: follow `agents/jx-comment-auditor.md` rules; tag any model-workaround heuristic with `[SCAFFOLDING-DEBT]` (`WHY:` + `RETIRE_WHEN:`).
8. **Pause on irreversible actions**: production ops, force-push, baseline lock, external writeback, or data deletion.

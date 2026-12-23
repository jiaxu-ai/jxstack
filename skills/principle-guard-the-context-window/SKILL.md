---
name: principle-guard-the-context-window
description: Keep the main orchestration thread sharp by delegating bulky scans, long logs, and multi-file searches to scoped subagents or scripts and returning compact structured summaries.
disable-model-invocation: true
---

# Guard the Context Window

A cluttered context degrades judgment, misses redlines, and hides failing output inside walls of logs.

- **Summarize via tools or subagents**: Filter test output, schema dumps, and search sweeps with scripts or scoped subagents; keep only decisions, exact file:line citations, and failure excerpts in the main thread.
- **Progressive skill loading**: Keep always-on `AGENTS.md` short and load playbooks and leaf principles only when the task triggers them.
- **Pointer over paste**: Pass file paths, commit SHAs, and artifact paths to subagents and PR bodies instead of inlining megabytes of raw logs.

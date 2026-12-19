---
name: principle-build-the-lever
description: Turn repeated manual checks or migrations into deterministic committed scripts that any reviewer or agent can rerun.
disable-model-invocation: true
---

# Build the Lever

When a check, fixture generator, audit, or verification run will happen more than once, commit a deterministic script with machine-readable output, `--check` / `--dry-run`, and actionable error messages. Save agent tokens for judgment calls, not repetitive clicking.

---
name: jx-create-verify
description: Generate a project-local runtime verification skill (verify-<app>) and feature map that drives a real industrial app, captures durable proof, and cleans up safely. Use for /jx-create-verify.
disable-model-invocation: true
---

# jx-create-verify

Generate a cold-readable, project-local verification skill (`.agents/skills/verify-<app>/SKILL.md` plus `features/`) tailored to this repository.

## 1. Interview the Repo (Not the User)

Extract from the codebase first; ask the user only what code cannot answer:
- **Surface**: Web UI, Electron desktop, Go HTTP/PG service, Python/CAD worker, CLI, or SQLite workbench.
- **Launch from empty state**: Exact command to boot against a disposable DB/workspace with migrations and synthetic seed data, plus true readiness check (not just open port).
- **Drive**: Prefer existing harnesses (Playwright, `jx-dev`, pytest, HTTP/curl, CLI). Use stable ARIA/data selectors, routes, or commands—never pixel coordinates.
- **Observe**: Screenshots/video, HTTP JSON, PostgreSQL row/audit cross-check, file SHA-256, and no-AI fallback verification where applicable.
- **Isolate**: Dedicated ports, temp dirs, and scratch DBs so verification never corrupts running dev instances or touches production.

## 2. Generate the Skill & Feature Map

Write `.agents/skills/verify-<app>/SKILL.md` with YAML frontmatter and concrete sections (zero placeholders):
- `Launch` (from empty state + readiness gate)
- `Doctor` (one read-only preflight check)
- `Drive` (real commands/selectors + DB/side-effect assertions)
- `Evidence` (where proof artifacts live; must survive cleanup)
- `Cleanup` (kill only PIDs started by this run; never kill by global process name)
- `Helpers` (executable scripts with exact invocation)

Seed `.agents/skills/verify-<app>/features/README.md` plus 3–5 feature files, each using: `Sub-features`, `How to get to it (user POV)`, `Driving it`, and `Gotchas`. Never weaken a journey to make missing seeds pass.

## 3. Prove End-to-End Before Hand-Off

Execute Launch → Doctor → drive ONE mapped feature → verify side effects → Cleanup → confirm proof artifacts survived teardown. An unexecuted verification skill is a draft, not a deliverable.

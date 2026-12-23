---
name: jx-customize
description: Draft or refresh a team- or role-specific <name>-mode overlay skill from workspace history and operator preferences while keeping jxstack invariants and checks underneath. Use for /jx-customize.
disable-model-invocation: true
---

# jx-customize

Create a concise, tailored `<name>-mode` overlay skill (for an individual engineer, team, or sub-domain such as `cad-mode` or `erp-mode`) that encodes durable working preferences while routing through `jxstack`'s playbooks, principles, and mechanical checks underneath.

## Steps

1. **Check for an existing mode skill**: Look in `.agents/skills/*-mode/SKILL.md` and `~/.agents/skills/*-mode/SKILL.md`. If one exists, default to updating it from history since its last edit rather than starting over.
2. **Mine workspace-scoped signals**: Inspect recent git commits, review comments, and active-workspace session history (never cross into unrelated project transcripts). Look for patterns repeated **2+ times**:
   - Output shape & language preferences
   - Domain verification commands & test seams
   - Delegation, model-role, and parallelism habits
   - Recurring corrections (route mechanically checkable ones to `/jx-correct`, not prose!)
3. **Ask 1–2 focused preference questions**: Use structured multiple-choice questions to capture deliberate conventions not visible in git history.
4. **Draft the minimal overlay skill**:
   - Place project/team modes in `.agents/skills/<name>-mode/SKILL.md`; personal modes in `~/.local/share/jxstack-custom/<name>-mode/` (linked into `~/.agents/skills/`).
   - Reference `jxstack` playbooks, principles, and checks by path—never copy-paste `jxstack` contents.
   - **Redline lock**: A custom overlay may tighten rigor, adjust tone, or add domain recipes, but **never** weaken `jxstack` irreversible human redlines, mutation proof, or air-gap/secrecy checks.
   - Keep `disable-model-invocation: true` by default unless the operator explicitly asks for auto-activation.
5. **Tighten & approve**: Pass the draft through `/jx-unslop`, present it to the operator for approval, and land it on a dedicated branch/PR when project-scoped.

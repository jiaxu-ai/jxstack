# Using jxstack in Cursor

## Registration

Install as a local or repository plugin reading `.cursor-plugin/plugin.json`.

## Tool Mapping

| jxstack Concept | Cursor Equivalent |
| --- | --- |
| Invoke skill `/jx-mode` or `/jx-*` | Slash command or read `<jxstack>/skills/<name>/SKILL.md` |
| Checklist / Todo | Built-in Todo list tool |
| Spawn worker / verifier subagent | `Task` tool (`run_in_background: true`, fresh subagent by default) |
| Cross-model review | Spawn `Task` on another vendor model |
| Project-local verification skill | `.cursor/skills/verify-<app>/SKILL.md` (or shared `.agents/skills/verify-<app>/SKILL.md`) |
| Forge operations | `gh` CLI (default) |

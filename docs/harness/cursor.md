# Using jxstack in Cursor

## Installation

Run the local installer from the `jxstack` repository root:

```bash
node scripts/jx-install.mjs --target cursor,agents
```

This links `~/.jxstack` to the repository root, installs `jx-mode` + explicit `jx-*` workflow skills into `~/.cursor/skills/`, and links the local plugin at `~/.cursor/plugins/local/jxstack` (reading `.cursor-plugin/plugin.json`).

## Tool Mapping

| jxstack Concept | Cursor Equivalent |
| --- | --- |
| Invoke skill `/jx-mode` or `/jx-*` | Slash command, Option+Enter custom mode, or read `~/.jxstack/skills/<name>/SKILL.md` |
| Checklist / Todo | Built-in Todo list tool |
| Spawn worker / verifier subagent | `Task` tool (`run_in_background: true`, fresh subagent by default) |
| Cross-model review | Spawn `Task` on another vendor model |
| Project-local verification skill | `.cursor/skills/verify-<app>/SKILL.md` (or shared `.agents/skills/verify-<app>/SKILL.md`) |
| Forge operations | `gh` CLI (default) |

# Using jxstack in Claude Code

## Installation

Run the local installer from the `jxstack` repository root:

```bash
node scripts/jx-install.mjs --target claude,agents
```

This links `~/.jxstack` to the repository root and installs `jx-mode` + explicit `jx-*` workflow skills into `~/.claude/skills/` (leaving the 28 `principle-*` leaves out of the always-indexed list). You can also load `.claude-plugin/plugin.json` directly.

## Tool Mapping

| jxstack Concept | Claude Code Equivalent |
| --- | --- |
| Invoke skill `/jx-mode` or `/jx-*` | Auto-discovered `jx-mode`, `/jx-*`, or `Read` `~/.jxstack/skills/<name>/SKILL.md` |
| Checklist / Todo | `TodoWrite` |
| Spawn worker / verifier subagent | `Agent` (`subagent_type: "general-purpose"` for writers, `"Explore"` for read-only audits) |
| Isolated worktree run | `isolation: "worktree"` |
| Project-local verification skill | `.claude/skills/verify-<app>/SKILL.md` (or shared `.agents/skills/verify-<app>/SKILL.md`) |
| Forge operations | `gh` CLI |

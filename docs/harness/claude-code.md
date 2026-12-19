# Using jxstack in Claude Code

## Registration

Load `.claude-plugin/plugin.json` or reference `<jxstack>/skills/` from project `.claude/skills/`.

## Tool Mapping

| jxstack Concept | Claude Code Equivalent |
| --- | --- |
| Invoke skill `/jx-mode` or `/jx-*` | `Read` `<jxstack>/skills/<name>/SKILL.md` and follow it |
| Checklist / Todo | `TodoWrite` |
| Spawn worker / verifier subagent | `Agent` (`subagent_type: "general-purpose"` for writers, `"Explore"` for read-only audits) |
| Isolated worktree run | `isolation: "worktree"` |
| Project-local verification skill | `.claude/skills/verify-<app>/SKILL.md` (or shared `.agents/skills/verify-<app>/SKILL.md`) |
| Forge operations | `gh` CLI |

# Using jxstack in Codex

## Registration

Load `.codex-plugin/plugin.json` or point workspace `AGENTS.md` to `<jxstack>/skills/jx-mode/SKILL.md`.

## Tool Mapping

| jxstack Concept | Codex Equivalent |
| --- | --- |
| Invoke skill `/jx-mode` or `/jx-*` | Read `<jxstack>/skills/<name>/SKILL.md` and follow it |
| Checklist / Todo | Structured plan updates |
| Spawn worker / verifier subagent | Subagent / parallel thread with `worker.md` as first line of brief |
| Project-local verification skill | `.agents/skills/verify-<app>/SKILL.md` |
| Forge operations | `gh` CLI |

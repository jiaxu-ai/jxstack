# Using jxstack in Antigravity

## Registration

Place or link `jxstack` as a plugin under `<workspace>/.agents/plugins/jxstack` or register its path in `.agents/plugins.json`.

## Tool Mapping

| jxstack Concept | Antigravity Equivalent |
| --- | --- |
| Invoke skill `/jx-mode` or `/jx-*` | Read `<jxstack>/skills/<name>/SKILL.md` and follow it |
| Checklist / Todo | `update_steps` |
| Spawn worker / verifier subagent | `invoke_subagent` (`TypeName: "self"` or `"research"`, distinct `Role`) |
| Clarify irreversible decisions | `ask_question` or direct text |
| Cross-model review | Pass a different vendor `Model` in `invoke_subagent` when available; otherwise flag `single-vendor-review` in receipt |
| Project-local verification skill | `.agents/skills/verify-<app>/SKILL.md` |
| Project-local formal verification skill | `.agents/skills/formal-<area>/SKILL.md` |

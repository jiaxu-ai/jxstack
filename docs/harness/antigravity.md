# Using jxstack in Antigravity

## Installation

Run the zero-dependency local installer from the `jxstack` repository root:

```bash
node scripts/jx-install.mjs --target antigravity,agents
```

This links `~/.jxstack` to the repository root, installs `jx-mode` into `~/.gemini/config/skills/jx-mode` (keeping Antigravity's skill budget lean), and links `jx-*` workflow skills under `~/.agents/skills/`. Alternatively, register `jxstack` per workspace under `<workspace>/.agents/plugins/jxstack`.

## Tool Mapping

| jxstack Concept | Antigravity Equivalent |
| --- | --- |
| Invoke skill `/jx-mode` or `/jx-*` | Auto-discovered `jx-mode` or read `~/.jxstack/skills/<name>/SKILL.md` |
| Checklist / Todo | `update_steps` |
| Spawn worker / verifier subagent | `invoke_subagent` (`TypeName: "self"` or `"research"`, distinct `Role`) |
| Clarify irreversible decisions | `ask_question` or direct text |
| Cross-model review | Pass a different vendor `Model` in `invoke_subagent` when available; otherwise flag `single-vendor-review` in receipt |
| Project-local verification skill | `.agents/skills/verify-<app>/SKILL.md` |
| Project-local formal verification skill | `.agents/skills/formal-<area>/SKILL.md` |

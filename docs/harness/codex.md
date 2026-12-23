# Using jxstack in Codex

## Installation

Run the local installer from the `jxstack` repository root:

```bash
node scripts/jx-install.mjs --target codex,agents
```

This links `~/.jxstack` to the repository root and installs `jx-mode` + explicit `jx-*` workflow skills into `~/.codex/skills/`. You can also load `.codex-plugin/plugin.json` directly.

## Tool Mapping

| jxstack Concept | Codex Equivalent |
| --- | --- |
| Invoke skill `/jx-mode` or `/jx-*` | Auto-discovered `jx-mode` or read `~/.jxstack/skills/<name>/SKILL.md` |
| Checklist / Todo | Structured plan updates |
| Spawn worker / verifier subagent | Subagent / parallel thread with `worker.md` as first line of brief |
| Project-local verification skill | `.agents/skills/verify-<app>/SKILL.md` |
| Forge operations | `gh` CLI |

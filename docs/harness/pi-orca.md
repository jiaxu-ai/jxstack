# Using jxstack in Pi & Orca

## Installation

Run the zero-dependency local installer from the `jxstack` repository root:

```bash
node scripts/jx-install.mjs
```

This creates:
- `~/.jxstack` pointing to the canonical `jxstack` repository root.
- Symlinks for `jx-mode` and explicit `jx-*` workflow skills under `~/.agents/skills/` and `~/.pi/agent/skills/` (while keeping the 28 `principle-*` leaves out of global skill lists so system prompts stay lean).
- A slim `jx-mode` entry under `~/.gemini/config/skills/` for Orca/Antigravity sessions.

Only `jx-mode` is auto-discoverable; workflow skills remain explicit (`/jx-correct`, `/jx-interrogate`, `/skill:jx-blast-radius`, etc.), and `jx-mode` reads sibling skills and principles on demand via `~/.jxstack/skills/`.

## Tool Mapping

| jxstack Concept | Pi / Orca Equivalent |
| --- | --- |
| Invoke skill `/jx-mode` or `/jx-*` | Auto-discovered `jx-mode` or explicit `/skill:jx-*` / read `~/.jxstack/skills/<name>/SKILL.md` |
| Checklist / Todo | `update_steps` (Orca/Antigravity) or structured checklist in reply |
| Spawn worker / verifier subagent | `invoke_subagent` (`TypeName: "self"` or `"research"`, distinct `Role`, `Workspace: "branch"` for isolated writes) |
| Clarify irreversible decisions | `ask_question` or direct text |
| Cross-model review | Pass a different vendor `Model` in `invoke_subagent` when available; otherwise mark `single-vendor-review` in receipt |
| Project-local verification skill | `.agents/skills/verify-<app>/SKILL.md` |
| Project-local formal verification skill | `.agents/skills/formal-<area>/SKILL.md` |

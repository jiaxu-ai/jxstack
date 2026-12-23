# 01 · Setup & Installation

## Industry-Standard Skill Install Architecture

`jxstack` separates **user-global skills** from **repository-pinned mechanical gates**:

1. **User-global managed store (`--mode copy`, default)**:
   ```bash
   node scripts/jx-install.mjs
   ```
   Copies a clean snapshot (skills, agents, checks, scripts, manifests, docs—never `.git`) into the canonical XDG data directory (`~/.local/share/jxstack`, with `~/.jxstack` pointing to it) and links skills into every **auto-detected** local harness (`~/.agents/skills`, `~/.pi/agent/skills`, `~/.claude/skills`, `~/.codex/skills`, `~/.cursor/skills`, `~/.gemini/config/skills`).
   - Deleting a feature branch, cleaning up an ephemeral git worktree, or moving your repo checkout **never breaks installed skills**.
   - Re-running `node scripts/jx-install.mjs` atomically refreshes the managed snapshot.

2. **Contributor live-link mode (`--mode link`)**:
   ```bash
   node scripts/jx-install.mjs --mode link
   ```
   Symlinks directly to your working checkout so edits to `jxstack` take effect immediately without reinstalling.

3. **Auto-detected vs explicit targets**:
   - Default `--target auto` installs into `~/.agents` plus only the harnesses whose config folders exist on your machine.
   - Override with `--target claude,cursor,antigravity` or `--target all`.
   - Antigravity/Orca defaults to `slim` (`jx-mode` only) so 28 leaf principles and explicit slash workflows never crowd out skill context budgets; `jx-mode` reads sibling skills via `~/.jxstack/skills/`.

4. **Per-role models & budget (`/jx-setup`)**:
   ```bash
   node scripts/jx-config.mjs --init --budget large --sync-rules
   ```
   Writes `~/.config/jxstack/models.json` and optionally mirrors rules for Cursor (`~/.cursor/rules/jxstack-models.mdc`) and Claude Code (`~/.claude/rules/jxstack-models.md`).

5. **Repository-pinned offline checks (CI & standalone clones)**:
   ```bash
   node scripts/jx-sync-checks.mjs --dest <target-repo>/tools/jxstack --checks jx-hygiene.mjs,jx-scaffolding-debt.mjs
   node scripts/jx-sync-checks.mjs --verify <target-repo>/tools/jxstack
   ```
   Vendors zero-dependency checks with a SHA-256 `manifest.json` so every business repository runs identical gates offline and in CI with zero sibling-repo reads.

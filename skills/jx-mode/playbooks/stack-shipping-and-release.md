# Playbook: Stack Shipping & Air-Gapped Release Prep

Use for verifying a PR stack for merge or preparing an offline/air-gapped factory release package.

1. **Independent verification per PR**: Spawn a fresh `jx-verifier` (never the author) per PR to execute the real check/user path and produce a signed `jx-proof-receipt.json` (`PASS` / `PASS+NOTES` / `FAIL`). Green CI alone is not sufficient for high-impact changes.
2. **Check patch drift across rebases**: Before reusing a verdict after rebase, compare `git patch-id` at the verdict SHA vs current head; re-verify any PR whose behavior patch changed.
3. **Land bottom-up contiguously**: Merge only the contiguous verified run from the bottom PR upward, retargeting child PRs to `main` one by one and confirming merged state via `gh pr view`. Stop at the first unverified or failing PR.
4. **Air-gapped release hard gates (ALWAYS PAUSE FOR HUMAN APPROVAL)**:
   - Backup first: Confirm off-host backup & restore drill passed.
   - Artifact pinning: Verify every binary, container image, tarball, and model manifest against `SHA256SUMS` with zero online fetch required.
   - No dev/demo data contamination: Confirm clean target environment and rollback bundle ready.
   - Post-deploy health smoke: `/healthz`, migration digest, core read/write smoke, and no-AI fallback check.
5. **Receipt**: Report verified run ceiling, each PR's `jx-proof-receipt.json` verdict, merged SHAs, and explicit human approval checkpoints.

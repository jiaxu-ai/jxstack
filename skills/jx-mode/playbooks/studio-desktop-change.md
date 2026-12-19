# Playbook: Studio Desktop & Host Bridge Change

Use for Electron/desktop shell, preload/IPC bridge, local signing/credentials, pinned runtime tarballs, or platform installers.

1. **Process-boundary security** (`principle-boundary-discipline`): Main process owns tokens, private keys, signing, and filesystem boundaries. Renderer must never receive raw secrets, arbitrary FS access, or unvetted host capabilities.
2. **Pinned runtime & airgap supply chain** (`principle-airgap-and-secrecy-by-default`): Consume only reviewed, SHA-256-verified runtime tarballs; never mutate vendor archives in place or import sibling repo source paths.
3. **Headless + real GUI verification**: Run frozen-lockfile install, typecheck, headless security/policy tests, AND real Electron Playwright GUI verification on the target OS whenever UI/IPC/window code changes. Explicitly list any platform-skipped checks.
4. **Cross-repo handshake**: Record producer commit SHA, artifact SHA-256, verification output, and rollback procedure in bidirectional PR links.
5. **Hygiene**: Confirm zero secrets, logs, screenshots, installers, or customer records are tracked (`jx-hygiene.mjs`).
6. **Receipt**: Report headless + GUI test counts, artifact SHA-256 verification, and security boundary test results.

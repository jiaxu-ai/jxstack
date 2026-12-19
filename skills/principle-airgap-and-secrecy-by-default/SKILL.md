---
name: principle-airgap-and-secrecy-by-default
description: Design for air-gapped on-prem factories, zero secret/customer-data leakage, SHA-256 pinned offline artifacts, and zero factory Node.js runtime assumptions.
disable-model-invocation: true
---

# Airgap and Secrecy by Default

- Assume production factories run air-gapped with strict IP/defense secrecy (`allow_cloud=False`).
- Never commit secrets, keys, `.env`, real customer drawings/records, local filesystem paths, or private network addresses; enforce via `jx-hygiene.mjs` before install/merge.
- Pin offline bundles, runtime tarballs, and cross-language contracts with SHA-256 checksums; compile factory-side business rules to standalone native binaries without requiring Node.js on the plant server.

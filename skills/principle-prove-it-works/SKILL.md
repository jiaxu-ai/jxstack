---
name: principle-prove-it-works
description: Verify changes against the real runtime artifact and inspect actual side effects rather than trusting compilation or mocks.
disable-model-invocation: true
---

# Prove It Works

"It compiles", "CI is green", or "the diff looks right" is not proof.
- Drive the real target surface (real PostgreSQL, real UI/Electron flow, real CLI, real OCCT/Dexel kernel) along the real user path.
- Inspect durable side effects (DB rows, audit trail, files, checksums, HTTP responses) alongside visible output.
- If a check could not run, mark it `UNVERIFIED` and state the exact blocker; never imply pass.

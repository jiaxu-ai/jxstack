---
name: jx-unslop
description: Strip vague AI prose, throat-clearing, and unverified certainty from reports, PR descriptions, docs, and commit messages. Use for /jx-unslop.
disable-model-invocation: true
---

# jx-unslop

Apply to replies, PR descriptions, RFCs, and docs:
- Lead with what changed, why it matters, and the exact proof.
- Replace vague adjectives ("comprehensive", "robust", "seamless", "significantly improved") with concrete numbers, file paths, and command results.
- Label every non-measured statement explicitly as `inferred`, `assumed`, or `unverified`.
- Keep sentences short and declarative; remove filler transitions and restated headings.

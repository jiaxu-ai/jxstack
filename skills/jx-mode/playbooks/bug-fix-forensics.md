# Playbook: Bug Fix & Forensics

Use for investigating and fixing defects across backend, frontend, desktop, geometry, or data pipelines.

1. **Reproduce first on the real surface** (`principle-prove-it-works`): Drive the actual failing flow via `verify-<app>` or a faithful integration repro. Capture failing logs/DB state/screenshots verbatim. Never ship speculative "just-in-case" patches.
2. **Binary-search root cause** (`principle-fix-root-causes`): Form competing hypotheses, inspect git history for prior regressions, instrument if state is opaque, and eliminate hypotheses with runtime evidence until the exact first point of failure survives.
3. **Attack shared premises** (`principle-attack-the-premise`): If two fix attempts fail the same gate, stop patching—write down their shared assumption and test it directly.
4. **Failing-test-first sequence** (`principle-sequence-verifiable-units`): Land the failing repro test before the minimal root-cause fix in commit history (or prove it fails before applying the fix and passes after).
5. **Blast-radius check**: For changes touching shared contracts, locks, or auth, run `/jx-blast-radius` to prove the one safety fact by running code.
6. **Promote repeated mistakes** (`principle-encode-lessons-in-structure`): If this bug belongs to a mistake class seen twice in git/PR history, invoke `/jx-correct` to add a permanent type, lint, or ratchet gate.
7. **Receipt**: Paste broken symptom, root cause (`file:line`), minimal fix, failing-then-passing repro output, and whether a structural gate was added.

---
name: jx-interrogate
description: Run independent or multi-model adversarial review against a diff, schema, or design. Only findings proven by running real code, SQL, or a repro survive. Use for /jx-interrogate.
disable-model-invocation: true
---

# jx-interrogate

Adversaries try to break a change or design. A finding survives **only** when an executed check proves it. Report verified findings; do not silently apply fixes.

## 1. Frame

- Scope defaults to the branch diff from `merge-base` with `main` through the working tree, or the exact paths/design named by the caller.
- Restate the goal and core invariants (mass conservation, tenant/entity isolation, lock ordering, no-AI fallback, air-gap hygiene) in 2–4 lines before spawning adversaries.

## 2. Fan Out Adversaries

Spawn 1–3 independent read-only/isolated subagents (prefer different model families when the harness supports it; otherwise mark `single-vendor-review`). Give each adversary the scope, invariants, and this brief:

> Try to break this change. Prove every finding with a real run against the code or a disposable scratch DB/harness: a failing test, SQL race repro, contract mismatch, or exact command output showing wrong behavior. Exclude style opinions, naming nits, or hypothetical risks you did not run. Report each finding with title, exact command, observed output, and required behavior. "No verified findings" is a valid outcome.

## 3. Re-Verify & Merge

- Independently rerun every reported repro command.
- Keep only findings whose rerun actually fails and violates the stated goal or an industrial invariant.
- Drop unverified speculation and merge duplicates sharing one root cause.

## 4. Output

- **Intent & Invariants**: concise restatement.
- **Verified Findings**: command, verbatim failure output, invariant broken, and which adversary found it (or `No verified findings`).
- **Dropped**: count per adversary and reason (unreproducible, out of scope, or non-bug).

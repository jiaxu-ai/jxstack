---
name: jx-tdd
description: Failing-test-first bug fix workflow with explicit guardrails against brittle mocks and fake coverage. Use for /jx-tdd or focused bug fixes with a cheap local test path.
disable-model-invocation: true
---

# jx-tdd

Make the broken behavior executable before touching production code, then land the smallest root-cause fix.

## Workflow

1. **Pinpoint observable failure**: Identify intended behavior, current faulty behavior, and the narrowest existing test suite (Go `testdb` integration test, TS `node --test`, Python `pytest`).
2. **Write the smallest failing test first**: Encode the external contract or invariant (`principle-test-behavior-not-implementation`), never private implementation details.
3. **Run and observe the real failure**: Confirm the test fails for the **exact** defect being fixed—not a compile error, missing fixture, or unrelated setup failure.
4. **Land the minimal root-cause fix**: Fix the first point where the system went wrong (`principle-fix-root-causes`), without weakening adjacent assertions or constraints.
5. **Rerun and check concurrency/hygiene**: Re-run the regression test (with `-race` for Go and `t.Parallel()` unless `t.Setenv`/documented opt-out) plus nearby suite checks.

## When NOT to Force a Unit Test

Prefer a real executable repro or integration check over a bad test. Never write a test that:
- Mostly asserts mock call sequences instead of real DB/HTTP/kernel behavior.
- Depends on wall-clock sleeps or global mutable state.
- Would be deleted right after proving the fix.

## Output

Report: exact failing-before command and failure output, exact passing-after command and output, and any nearby regression checks run.

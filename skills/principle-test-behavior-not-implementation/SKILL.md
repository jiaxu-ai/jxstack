---
name: principle-test-behavior-not-implementation
description: Assert observable domain invariants and user-visible outcomes rather than private implementation details.
disable-model-invocation: true
---

# Test Behavior, Not Implementation

A valid test fails when the business invariant or user contract breaks and keeps passing when internals are refactored cleanly. Delete or rewrite tests that only mirror mock call order or private helper names.

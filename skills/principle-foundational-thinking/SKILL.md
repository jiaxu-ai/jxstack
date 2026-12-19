---
name: principle-foundational-thinking
description: Choose core data structures, ownership, and concurrency boundaries before writing logic.
disable-model-invocation: true
---

# Foundational Thinking

Before writing implementation code, answer three questions explicitly:
1. What is the exact canonical data shape and who owns writes to it?
2. What must be built and verified as foundation before features fan out on top of it?
3. What mutable state could concurrent actors touch, and how is it isolated or ordered?

Reject patching symptoms into the wrong layer when fixing the underlying data shape eliminates the entire bug class.

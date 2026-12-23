# 03 · Understand & Architect Before Coding

Speed in industrial software comes from locking down the right boundary before writing code.

## When to Reach for Each Skill

| Situation | Skill | What You Get |
| --- | --- | --- |
| Returning to an active area after days away | `/jx-recall` | 4-part state brief (`Capsule`, `Threads`, `Problems`, `Next move`) verified against live git/PR state |
| Need a plain-language update + pending decisions | `/jx-ketchup` | Short catch-up with every human approval self-contained and decidable |
| Request feels vague or shallow | `/jx-sharpen` | Missing expert rigor, rawest source material, methods, and an outside proof oracle—returns a sharper prompt without prematurely coding |
| Struggling to name the real architectural pattern | `/jx-reframe` | 8–12 verified domain terms + 2–3 neighboring fields (and where analogies break) |
| Legacy constraint looks "weird" or redundant | `/jx-why` | Cited archaeology from git history, PRs, and `docs/` decision records so you never delete a real factory invariant |
| Change crosses a schema, IPC, or repo boundary | `/jx-architect` | Two distinct data-shape/ownership sketches, lock ordering, and verification seam before editing code |
| Small diff with potential hidden ripple effects | `/jx-blast-radius` | Cross-schema, wire-format, and downstream breakage map with the safety assumption proven by running code |

## Rule of Thumb

Never rewrite or "simplify away" a factory rule until `/jx-why` confirms its origin, and never code across a process/schema seam before `/jx-architect` names single-writer ownership.

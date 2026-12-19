---
name: jx-no-prose
description: Audit agent-facing markdown and AI scaffolding debt, replace enforceable prose with code/lints/tests, and prune remaining text or heuristics via blinded ablation. Use for /jx-no-prose.
disable-model-invocation: true
---

# jx-no-prose

Audit agent-facing markdown (`AGENTS.md`, `CLAUDE.md`, `.agents/**`, `.cursor/**`, spec docs) and `[SCAFFOLDING-DEBT]` blocks.

## 1. Inventory & Classify

Record byte sizes before edits. Classify each claim into:
- **Redundant**: Restates code, types, scripts, or an already-active linter/CI gate → **delete**.
- **Mechanically enforceable**: Can become a type, lint, ratchet, or test → **encode + mutation-prove + delete prose**.
- **Temporary AI scaffolding**: Workaround compensating for model limitations → **verify `[SCAFFOLDING-DEBT]` (`WHY` + `RETIRE_WHEN`) and queue for A/B ablation**.
- **Irreducible operational/security guardrail**: Real policy or safety redline that code cannot yet check → **keep concise until enforcing code exists**.

Never delete deterministic system-of-record contracts (DB constraints, RLS, single-writer boundaries, compiled rules, OCCT/Dexel collision kernels).

## 2. Blinded Ablation for Surviving Prose / Scaffolding

When significant prose or scaffolding remains:
1. Pick 1–2 real representative repo tasks with objective automated probes/evals.
2. Pre-register the keep bar before running (e.g., larger text/scaffolding must beat minimal baseline by a clear median margin with zero red-line regressions).
3. Run isolated blinded replicates (sanitize branch names/labels; audit transcripts for actual file opens and zero cross-run leakage).
4. Grade with automated probes plus a cross-vendor judge; delete everything that misses the pre-registered bar.

# Playbook: CAD/CAM, Geometry & Industrial Vision Change

Use for 2D/3D drawing verification, OCCT B-Rep, HLR, Rust Dexel collision simulation, CAM toolpaths, NX Bridge, or MBD/VLM extraction.

1. **Contract & cross-language parity**: Update worker OpenAPI contract (`make contract`) and verify zero untyped dict serialization drift. Run cross-language motion/feature parity (Python ↔ Rust ↔ C# ↔ TS) with pinned SHA-256 fixtures.
2. **Metamorphic & physical-safety invariants**:
   - CAD/STEP/HLR: Rigid translation/rotation and non-interacting PMI permutation preserve extracted features and GD&T tolerances.
   - CAM/Dexel: Enlarging tool/holder/fixture envelopes never turns a collision into safe; verify 3-zone (flute/shank/holder) interference.
3. **Scaffolding debt discipline** (`principle-scaffolding-has-an-expiry`): If adding any heuristic pixel/regex/prompt workaround for current model limits, tag it with `[SCAFFOLDING-DEBT]` (`WHY:` + `RETIRE_WHEN:`) and pass `jx-scaffolding-debt.mjs`.
4. **Epistemic honesty**: Missing dimensions, unreadable symbols, or ambiguous views must output explicit `unknown` / review-required states—never hallucinate tolerances or swallow multi-hole callouts.
5. **Offline benchmark vetting**: Run frozen blind evals (zero train/test leakage, `allow_cloud=False`) and vet claimed accuracy/speedup gains with `/jx-benchmark-checklist`.
6. **Receipt**: Report parity check, metamorphic test results, eval metrics with dataset split verification, and scaffolding debt delta.

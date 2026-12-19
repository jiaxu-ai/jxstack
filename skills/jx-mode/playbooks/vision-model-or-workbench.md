# Playbook: Vision Workbench & Annotation Change

Use for engineering drawing annotation workbenches, OBB/OCR workers, dataset audits, and SQLite workspace recovery tools.

1. **Labeling & human-approval policy**: Preserve immutable source-image SHA-256 checks, complete-callout boxing, explicit `unknown` for missing tolerances, and hard separation between inference and human sign-off. Models must never self-approve drawings or trigger unattended training.
2. **Workspace & data isolation**: Keep real factory drawings, weights, and private SQLite workspaces outside git repositories. Test only against synthetic fixtures.
3. **Backup & restore drill**: Whenever storage schema, migration, or save logic changes, run read-only snapshot hashing, backup/restore roundtrip, and `PRAGMA integrity_check`.
4. **Leakage & split audit**: Verify zero pixel-hash duplicates or train/val group leakage across splits; verify staged coordinate/tiling/NMS transforms with boundary or property tests.
5. **Runtime proof**: Launch demo mode on synthetic drawings, drive the annotation review and save flow end-to-end, verify persistence, and run cleanup without deleting proof artifacts.
6. **Receipt**: Report unit/check suite pass, SQLite backup/restore verification, and zero private asset tracking.

import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { applyOverrides, defaultConfig, loadConfig, saveConfig } from '../scripts/jx-config.mjs';
import { inspectStatus, installLocal, uninstallLocal } from '../scripts/jx-install.mjs';
import { syncChecks, verifyVendoredChecks } from '../scripts/jx-sync-checks.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('jx-install copy mode installs into managed store, auto-detects harnesses, survives source removal, and refuses clobbering', () => {
  const fakeHome = mkdtempSync(join(tmpdir(), 'jx-install-copy-'));
  const tempSource = mkdtempSync(join(tmpdir(), 'jx-install-src-'));
  try {
    // Only simulate Claude + Antigravity present on this machine (no Cursor/Codex/Pi)
    mkdirSync(join(fakeHome, '.claude'), { recursive: true });
    mkdirSync(join(fakeHome, '.gemini', 'config'), { recursive: true });
    cpSync(REPO_ROOT, tempSource, {
      recursive: true,
      filter: (src) => !src.includes(`${join(REPO_ROOT, '.git')}`),
    });

    const first = installLocal({ sourceRoot: tempSource, homeDir: fakeHome, installMode: 'copy', targets: 'auto' });
    assert.equal(first.ok, true);
    assert.deepEqual(first.resolvedTargets, ['agents', 'claude', 'antigravity']);
    assert.equal(existsSync(join(fakeHome, '.local', 'share', 'jxstack', 'plugin.json')), true);
    assert.equal(existsSync(join(fakeHome, '.jxstack', 'skills', 'jx-mode', 'SKILL.md')), true);
    assert.equal(existsSync(join(fakeHome, '.claude', 'skills', 'jx-mode', 'SKILL.md')), true);
    assert.equal(existsSync(join(fakeHome, '.gemini', 'config', 'skills', 'jx-mode', 'SKILL.md')), true);
    // Uninstalled harnesses must NOT be polluted
    assert.equal(existsSync(join(fakeHome, '.cursor')), false);
    assert.equal(existsSync(join(fakeHome, '.codex')), false);
    // Antigravity stays slim & principles stay out of global skill dirs
    assert.equal(existsSync(join(fakeHome, '.gemini', 'config', 'skills', 'jx-correct')), false);
    assert.equal(existsSync(join(fakeHome, '.agents', 'skills', 'principle-prove-it-works')), false);

    // Proof of permanence: deleting the original source checkout does NOT break the managed install
    rmSync(tempSource, { recursive: true, force: true });
    assert.equal(inspectStatus({ homeDir: fakeHome, targets: 'auto' }).ok, true);
    assert.equal(existsSync(join(fakeHome, '.agents', 'skills', 'jx-mode', 'SKILL.md')), true);

    // Uninstall removes managed symlinks and managed store
    const un = uninstallLocal({ homeDir: fakeHome });
    assert.equal(un.storeRemoved, true);
    assert.equal(existsSync(join(fakeHome, '.local', 'share', 'jxstack')), false);
    assert.equal(existsSync(join(fakeHome, '.jxstack')), false);

    // Mutation proof: refuses to overwrite a pre-existing non-symlink directory
    const foreignDir = join(fakeHome, '.agents', 'skills', 'jx-mode');
    mkdirSync(foreignDir, { recursive: true });
    writeFileSync(join(foreignDir, 'SKILL.md'), 'user custom skill\n');
    const conflictRun = installLocal({ sourceRoot: REPO_ROOT, homeDir: fakeHome, targets: 'agents' });
    assert.equal(conflictRun.ok, false);
    assert.equal(conflictRun.conflicts.length, 1);
    assert.equal(readFileSync(join(foreignDir, 'SKILL.md'), 'utf8'), 'user custom skill\n');
  } finally {
    rmSync(fakeHome, { recursive: true, force: true });
    rmSync(tempSource, { recursive: true, force: true });
  }
});

test('jx-install link mode links directly to source checkout idempotently', () => {
  const fakeHome = mkdtempSync(join(tmpdir(), 'jx-install-link-'));
  try {
    const res = installLocal({ sourceRoot: REPO_ROOT, homeDir: fakeHome, installMode: 'link', targets: 'all' });
    assert.equal(res.ok, true);
    assert.equal(res.targetRoot, REPO_ROOT);
    assert.equal(inspectStatus({ sourceRoot: REPO_ROOT, homeDir: fakeHome, targets: 'all' }).ok, true);
    const second = installLocal({ sourceRoot: REPO_ROOT, homeDir: fakeHome, installMode: 'link', targets: 'all' });
    assert.ok(second.results.every((r) => r.action === 'unchanged'));
  } finally {
    rmSync(fakeHome, { recursive: true, force: true });
  }
});

test('jx-config writes canonical models.json and mirrors only detected Cursor/Claude rule files', () => {
  const fakeHome = mkdtempSync(join(tmpdir(), 'jx-config-test-'));
  try {
    mkdirSync(join(fakeHome, '.claude'), { recursive: true });
    const updated = applyOverrides(defaultConfig('large'), {
      budget: 'medium',
      sets: ['verifier=model-a', 'arena_runners=model-a,model-b'],
    });
    const saved = saveConfig(updated, { homeDir: fakeHome, syncRules: true });
    assert.equal(existsSync(saved.file), true);
    assert.equal(saved.mirrored.length, 1);
    assert.ok(saved.mirrored[0].endsWith('jxstack-models.md'));
    assert.equal(existsSync(join(fakeHome, '.cursor')), false);

    const loaded = loadConfig(fakeHome);
    assert.equal(loaded.exists, true);
    assert.equal(loaded.config.budget, 'medium');
    assert.deepEqual(loaded.config.roles.arena_runners, ['model-a', 'model-b']);
  } finally {
    rmSync(fakeHome, { recursive: true, force: true });
  }
});

test('jx-sync-checks vendors checks with SHA-256 manifest and catches tampering (mutation proof)', () => {
  const dest = mkdtempSync(join(tmpdir(), 'jx-sync-test-'));
  try {
    const res = syncChecks({
      sourceRoot: REPO_ROOT,
      destDir: dest,
      checks: ['jx-hygiene.mjs', 'jx-scaffolding-debt.mjs'],
    });
    assert.equal(res.manifest.schema, 'jx.vendored_checks.v1');
    assert.equal(verifyVendoredChecks(dest).ok, true);

    writeFileSync(join(dest, 'jx-hygiene.mjs'), `${readFileSync(join(dest, 'jx-hygiene.mjs'), 'utf8')}\n// tampered\n`);
    const tampered = verifyVendoredChecks(dest);
    assert.equal(tampered.ok, false);
    assert.ok(tampered.errors.some((e) => e.includes('sha256 mismatch')));
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { applyOverrides, defaultConfig, loadConfig, saveConfig } from '../scripts/jx-config.mjs';
import {
  computeChecksIntegrity,
  inspectStatus,
  installLocal,
  uninstallLocal,
  verifySnapshotIntegrity,
} from '../scripts/jx-install.mjs';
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

test('P0 regression: copy mode refuses to overwrite an unmanaged non-empty --store directory and preserves user files', () => {
  const fakeHome = mkdtempSync(join(tmpdir(), 'jx-install-p0-home-'));
  const userDir = mkdtempSync(join(tmpdir(), 'jx-install-p0-store-'));
  try {
    const keepFile = join(userDir, 'important.txt');
    writeFileSync(keepFile, 'do not delete\n');

    const res = installLocal({
      sourceRoot: REPO_ROOT,
      homeDir: fakeHome,
      storeDir: userDir,
      installMode: 'copy',
      targets: ['agents'],
    });
    assert.equal(res.ok, false);
    assert.equal(res.conflicts.length, 1);
    assert.match(res.conflicts[0].reason, /unmanaged non-empty directory/);
    assert.equal(existsSync(keepFile), true);
    assert.equal(readFileSync(keepFile, 'utf8'), 'do not delete\n');
    assert.equal(existsSync(join(fakeHome, '.jxstack')), false);
  } finally {
    rmSync(fakeHome, { recursive: true, force: true });
    rmSync(userDir, { recursive: true, force: true });
  }
});

test('P1 regression: per-target uninstall preserves shared store and ~/.jxstack while another harness still references it', () => {
  const fakeHome = mkdtempSync(join(tmpdir(), 'jx-install-p1-home-'));
  try {
    const installed = installLocal({
      sourceRoot: REPO_ROOT,
      homeDir: fakeHome,
      installMode: 'copy',
      targets: ['codex', 'claude'],
      profile: 'slim',
    });
    assert.equal(installed.ok, true);

    // Uninstall codex only -> claude must remain intact & readable
    const partial = uninstallLocal({ homeDir: fakeHome, targets: ['codex'] });
    assert.equal(partial.ok, true);
    assert.equal(partial.storeRemoved, false);
    assert.deepEqual(partial.remainingHarnesses, ['claude']);
    assert.equal(existsSync(join(fakeHome, '.codex', 'skills', 'jx-mode')), false);
    assert.equal(existsSync(join(fakeHome, '.jxstack', 'plugin.json')), true);
    assert.equal(existsSync(join(fakeHome, '.local', 'share', 'jxstack', 'plugin.json')), true);
    const claudeSkill = join(fakeHome, '.claude', 'skills', 'jx-mode', 'SKILL.md');
    assert.equal(existsSync(claudeSkill), true);
    assert.match(readFileSync(claudeSkill, 'utf8'), /name:\s*jx-mode/);
    assert.equal(inspectStatus({ homeDir: fakeHome, targets: ['claude'], profile: 'slim' }).ok, true);

    // Uninstalling the final remaining harness removes shared store and ~/.jxstack
    const finalUn = uninstallLocal({ homeDir: fakeHome, targets: ['claude'] });
    assert.equal(finalUn.ok, true);
    assert.equal(finalUn.storeRemoved, true);
    assert.deepEqual(finalUn.remainingHarnesses, []);
    assert.equal(existsSync(join(fakeHome, '.jxstack')), false);
    assert.equal(existsSync(join(fakeHome, '.local', 'share', 'jxstack')), false);
  } finally {
    rmSync(fakeHome, { recursive: true, force: true });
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

test('P1 regression: copy install writes verifiable 40-char commit + checks SHA-256 manifest and catches drift/tampering', () => {
  const fakeHome = mkdtempSync(join(tmpdir(), 'jx-snap-home-'));
  const fakeRepo = mkdtempSync(join(tmpdir(), 'jx-snap-repo-'));
  try {
    cpSync(REPO_ROOT, fakeRepo, {
      recursive: true,
      filter: (src) => !src.includes(`${join(REPO_ROOT, '.git')}`),
    });
    execFileSync('git', ['-C', fakeRepo, 'init', '-q', '-b', 'main']);
    execFileSync('git', ['-C', fakeRepo, 'config', 'user.name', 'test']);
    execFileSync('git', ['-C', fakeRepo, 'config', 'user.email', 'test@example.invalid']);
    execFileSync('git', ['-C', fakeRepo, 'add', '.']);
    execFileSync('git', ['-C', fakeRepo, 'commit', '-q', '-m', 'init']);
    const headSha = execFileSync('git', ['-C', fakeRepo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    assert.match(headSha, /^[0-9a-f]{40}$/);

    const expectedIntegrity = computeChecksIntegrity(fakeRepo);
    const installed = installLocal({
      sourceRoot: fakeRepo,
      homeDir: fakeHome,
      installMode: 'copy',
      targets: ['agents'],
    });
    assert.equal(installed.ok, true);
    const storeDir = installed.targetRoot;

    // 1. Exact commit & digest match succeeds (both API and CLI --verify-snapshot)
    const valid = verifySnapshotIntegrity(storeDir, {
      expectedCommit: headSha,
      expectedChecksDigest: expectedIntegrity.checks_digest,
    });
    assert.equal(valid.ok, true, valid.errors.join('; '));
    assert.equal(valid.commit, headSha);
    assert.equal(valid.dirty, false);
    const cliOk = execFileSync(
      process.execPath,
      [
        join(REPO_ROOT, 'scripts', 'jx-install.mjs'),
        '--verify-snapshot',
        storeDir,
        '--expect-commit',
        headSha,
        '--expect-digest',
        expectedIntegrity.checks_digest,
      ],
      { encoding: 'utf8' },
    );
    assert.match(cliOk, /\[OK\] jxstack snapshot verified/);

    // 2. Stale / mismatched commit fails
    const staleCommit = verifySnapshotIntegrity(storeDir, {
      expectedCommit: '0'.repeat(40),
      expectedChecksDigest: expectedIntegrity.checks_digest,
    });
    assert.equal(staleCommit.ok, false);
    assert.ok(staleCommit.errors.some((e) => e.includes('commit mismatch')));

    // 3. Tampering with a check file fails both per-file sha256 and checks_digest
    const hygieneFile = join(storeDir, 'checks', 'jx-hygiene.mjs');
    writeFileSync(hygieneFile, `${readFileSync(hygieneFile, 'utf8')}\n// tampered\n`);
    const tampered = verifySnapshotIntegrity(storeDir, {
      expectedCommit: headSha,
      expectedChecksDigest: expectedIntegrity.checks_digest,
    });
    assert.equal(tampered.ok, false);
    assert.ok(tampered.errors.some((e) => e.includes('sha256 mismatch')));
    assert.ok(tampered.errors.some((e) => e.includes('checks_digest mismatch')));

    // 4. Missing metadata fails
    rmSync(join(storeDir, '.jxstack-install.json'));
    const missingMeta = verifySnapshotIntegrity(storeDir, { expectedCommit: headSha });
    assert.equal(missingMeta.ok, false);
    assert.ok(missingMeta.errors.some((e) => e.includes('.jxstack-install.json')));

    // 5. Dirty source checkout sets dirty=true and fails pinned commit verification
    writeFileSync(join(fakeRepo, 'README.md'), `${readFileSync(join(fakeRepo, 'README.md'), 'utf8')}\n`);
    const dirtyStore = mkdtempSync(join(tmpdir(), 'jx-snap-dirty-'));
    try {
      const dirtyInstall = installLocal({
        sourceRoot: fakeRepo,
        homeDir: fakeHome,
        storeDir: dirtyStore,
        installMode: 'copy',
        targets: ['agents'],
      });
      assert.equal(dirtyInstall.ok, true);
      const dirtyVerify = verifySnapshotIntegrity(dirtyStore, { expectedCommit: headSha });
      assert.equal(dirtyVerify.ok, false);
      assert.ok(dirtyVerify.errors.some((e) => e.includes('dirty')));
    } finally {
      rmSync(dirtyStore, { recursive: true, force: true });
    }
  } finally {
    rmSync(fakeHome, { recursive: true, force: true });
    rmSync(fakeRepo, { recursive: true, force: true });
  }
});

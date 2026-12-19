import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { verifyPluginRepo } from '../checks/jx-plugin-check.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('jxstack repository itself passes all plugin, manifest, playbook, principle, and link checks', () => {
  assert.deepEqual(verifyPluginRepo(REPO_ROOT), []);
});

test('mutation proof: catches broken manifest version mismatch and orphan playbook', () => {
  const copy = mkdtempSync(join(tmpdir(), 'jx-plugin-mut-'));
  try {
    cpSync(REPO_ROOT, copy, {
      recursive: true,
      filter: (src) => !src.includes(`${join(REPO_ROOT, '.git')}`),
    });
    const cursorManifest = join(copy, '.cursor-plugin', 'plugin.json');
    const data = JSON.parse(readFileSync(cursorManifest, 'utf8'));
    data.version = '9.9.9';
    writeFileSync(cursorManifest, JSON.stringify(data, null, 2));
    writeFileSync(join(copy, 'skills', 'jx-mode', 'playbooks', 'orphan-playbook.md'), '# orphan\n');

    const errs = verifyPluginRepo(copy);
    assert.ok(errs.some((e) => e.includes('version mismatch')));
    assert.ok(errs.some((e) => e.includes('orphan playbook')));
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
});

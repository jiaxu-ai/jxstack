import assert from 'node:assert/strict';
import test from 'node:test';
import { applyRatchet, scanFileContent } from '../checks/jx-hygiene.mjs';

test('public mode passes clean source and safe .env.example', () => {
  assert.deepEqual(scanFileContent('src/index.ts', 'export const ok = 42;\n', { mode: 'public' }), []);
  assert.deepEqual(scanFileContent('deploy/.env.example', 'PORT=8080\n', { mode: 'public' }), []);
});

test('mutation proof: catches secrets, local paths, private IPs, binary, and real .env', () => {
  const pem = ['-----BEGIN RSA PRIVATE ', 'KEY-----\nabc'].join('');
  assert.ok(scanFileContent('a.txt', pem, { mode: 'public' }).some((f) => f.rule === 'private-key-block'));

  const ghp = ['ghp_', '1234567890abcdefghij12345'].join('');
  assert.ok(scanFileContent('a.ts', `const t = "${ghp}";`, { mode: 'private' }).some((f) => f.rule === 'github-token'));

  const localPath = ['/', 'Users', '/alice/work/file.go'].join('');
  const pathFindings = scanFileContent('doc.md', `line1\nsee ${localPath}`, { mode: 'public' });
  assert.ok(pathFindings.some((f) => f.rule === 'local-filesystem-path' && f.line === 2));
  assert.ok(scanFileContent('doc.md', `see ${localPath}`, { mode: 'private' }).some((f) => f.rule === 'local-filesystem-path' && f.line === 1));

  const privIp = ['192', '168', '10', '55'].join('.');
  assert.ok(scanFileContent('cfg.yaml', `host: ${privIp}`, { mode: 'public' }).some((f) => f.rule === 'private-ipv4'));
  assert.deepEqual(scanFileContent('cfg.yaml', `host: ${privIp}`, { mode: 'private' }), []);

  assert.ok(scanFileContent('.env.local', 'SECRET=1', { mode: 'private' }).some((f) => f.rule === 'excluded-env'));
  assert.ok(scanFileContent('blob.dat', 'a\0b', { mode: 'public' }).some((f) => f.rule === 'binary-file'));
});

test('exact ratchet blocks new violations and flags stale entries', () => {
  const ratchet = { entries: { 'legacy.md::local-filesystem-path': 1 } };
  assert.equal(applyRatchet([{ path: 'legacy.md', rule: 'local-filesystem-path' }], ratchet).ok, true);
  assert.equal(
    applyRatchet(
      [
        { path: 'legacy.md', rule: 'local-filesystem-path' },
        { path: 'new.md', rule: 'local-filesystem-path' },
      ],
      ratchet,
    ).ok,
    false,
  );
  const stale = applyRatchet([], ratchet);
  assert.equal(stale.ok, false);
  assert.equal(stale.stale.length, 1);
});

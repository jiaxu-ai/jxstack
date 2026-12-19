import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { applyGoRatchet, scanGoTestFile, scanSingleBaseline } from '../checks/jx-go-test-hygiene.mjs';

test('accepts parallel test with testdb.Truncate and explicit t.Setenv / jx:no-parallel opt-outs', () => {
  const cleanGo = `package foo
import "testing"
func TestGood(t *testing.T) {
	t.Parallel()
	testdb.Truncate(ctx, pool, "TRUNCATE stock_move")
}
func TestEnv(t *testing.T) {
	t.Setenv("FOO", "1")
}
//jx:no-parallel serializes cluster role lock
func TestSerial(t *testing.T) {
	_ = t
}
`;
  assert.deepEqual(scanGoTestFile('internal/stock/service_test.go', cleanGo), []);
});

test('mutation proof: catches raw TRUNCATE, missing t.Parallel, and premature 00002 migration', () => {
  const badGo = `package foo
import "testing"
func TestBad(t *testing.T) {
	pool.Exec(ctx, "TRUNCATE TABLE stock_move")
}
`;
  const findings = scanGoTestFile('internal/stock/service_test.go', badGo);
  assert.ok(findings.some((f) => f.rule === 'raw-truncate'));
  assert.ok(findings.some((f) => f.rule === 'missing-t-parallel' && f.symbol === 'TestBad'));

  const dir = mkdtempSync(join(tmpdir(), 'jx-mig-'));
  try {
    writeFileSync(join(dir, '00001_baseline.sql'), '-- baseline\n');
    assert.deepEqual(scanSingleBaseline(dir, dir), []);
    writeFileSync(join(dir, '00002_extra.sql'), '-- premature\n');
    const migFindings = scanSingleBaseline(dir, dir);
    assert.equal(migFindings.length, 1);
    assert.equal(migFindings[0].rule, 'premature-migration');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  const ratchet = { entries: { 'internal/stock/service_test.go::missing-t-parallel::TestBad': 1 } };
  assert.equal(applyGoRatchet(findings, ratchet).ok, false);
});

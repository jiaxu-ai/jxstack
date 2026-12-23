import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { applyGoRatchet, scanGoTestFile, scanSingleBaseline } from '../checks/jx-go-test-hygiene.mjs';

test('accepts parallel test with multi-line testdb.Truncate, error logs, strings with braces, and explicit opt-outs', () => {
  const cleanGo = `package foo
import "testing"
func TestGood(t *testing.T) {
	t.Parallel()
	_ = "{" // unmatched brace inside string must not break function boundary
	if err := testdb.Truncate(ctx, pool, \`
		UPDATE master.location SET frozen_by_take_id = NULL;
		TRUNCATE TABLE
			stock.stock_move, stock.stock_balance
		RESTART IDENTITY CASCADE
	\`); err != nil {
		t.Fatalf("truncate tables: %v", err)
	}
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

test('mutation proof: catches single-line, multi-line, fmt.Sprintf, lowercase/mixed-case, and TABLE-omitted raw TRUNCATE, missing t.Parallel, and premature 00002 migration', () => {
  const badGo = `package foo
import (
	"fmt"
	"testing"
)
const q = "truncate table stuff"
const qMixed = "Truncate Table stock.stock_move"
const qNoTable = "truncate sales.promise"
const qNoTableBare = "truncate stock_move"
func TestBad(t *testing.T) {
	pool.Exec(ctx, "TRUNCATE TABLE stock_move")
	pool.Exec(ctx, \`
		TRUNCATE TABLE stock_balance CASCADE
	\`)
	pool.Exec(ctx, fmt.Sprintf("TRUNCATE TABLE %s", name))
	pool.Exec(ctx, fmt.Sprintf("truncate %s", name))
	pool.Exec(ctx, q)
	pool.Exec(ctx, qNoTable)
}
`;
  const findings = scanGoTestFile('internal/stock/service_test.go', badGo);
  const truncs = findings.filter((f) => f.rule === 'raw-truncate');
  assert.equal(truncs.length, 8);
  assert.deepEqual(
    truncs.map((f) => f.line),
    [6, 7, 8, 9, 11, 13, 15, 16],
  );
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

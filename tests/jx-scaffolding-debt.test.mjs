import assert from 'node:assert/strict';
import test from 'node:test';
import { scanScaffoldingDebtText } from '../checks/jx-scaffolding-debt.mjs';

test('accepts complete [SCAFFOLDING-DEBT] header with WHY and RETIRE_WHEN', () => {
  const sample = [
    '# [SCAFFOLDING-DEBT]',
    '# WHY: 4B vision model misses rotated fraction callouts >30% on phone photos',
    '# RETIRE_WHEN: upgraded local VLM clears >=95% precision on blind eval set without heuristic',
    'def fallback_crop(): pass',
  ].join('\n');
  const res = scanScaffoldingDebtText('worker/crop.py', sample);
  assert.equal(res.errors.length, 0);
  assert.equal(res.items.length, 1);
  assert.match(res.items[0].why, /4B vision/);
  assert.match(res.items[0].retireWhen, /95% precision/);
});

test('mutation proof: rejects [SCAFFOLDING-DEBT] missing RETIRE_WHEN or WHY', () => {
  const missingRetire = '# [SCAFFOLDING-DEBT]\n# WHY: temporary workaround\ndef f(): pass\n';
  const res1 = scanScaffoldingDebtText('a.py', missingRetire);
  assert.equal(res1.errors.length, 1);

  const missingWhy = '// [SCAFFOLDING-DEBT]\n// RETIRE_WHEN: next release\n';
  const res2 = scanScaffoldingDebtText('b.ts', missingWhy);
  assert.equal(res2.errors.length, 1);
});

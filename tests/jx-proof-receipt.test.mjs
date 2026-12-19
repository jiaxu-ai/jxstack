import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTemplate, validateReceipt } from '../checks/jx-proof-receipt.mjs';

test('valid template passes receipt validation', () => {
  assert.deepEqual(validateReceipt(buildTemplate('schema-ledger-change')), []);
  assert.deepEqual(validateReceipt(buildTemplate('shopfloor-feature')), []);
});

test('mutation proof: rejects self-verified high-impact PR, missing mutation proof, missing no-AI fallback, and PASS with FAIL gate', () => {
  const selfVerified = buildTemplate('schema-ledger-change');
  selfVerified.verifier.independent_from_author = false;
  assert.ok(validateReceipt(selfVerified).some((e) => e.includes('independent_from_author')));

  const noMutation = buildTemplate('praxis-rule-change');
  delete noMutation.gates.mutation_proof;
  assert.ok(validateReceipt(noMutation).some((e) => e.includes('mutation_proof')));

  const noFallback = buildTemplate('shopfloor-feature');
  noFallback.gates.no_ai_fallback = 'SKIPPED';
  assert.ok(validateReceipt(noFallback).some((e) => e.includes('no_ai_fallback')));

  const dishonestPass = buildTemplate('bug-fix-forensics');
  dishonestPass.gates.unit_and_race = 'FAIL';
  assert.ok(validateReceipt(dishonestPass).some((e) => e.includes('cannot be PASS')));
});

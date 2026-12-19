#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const VALID_PLAYBOOKS = new Set([
  'schema-ledger-change',
  'praxis-rule-change',
  'shopfloor-feature',
  'erp-connector-sync',
  'cad-cam-geometry-change',
  'studio-desktop-change',
  'vision-model-or-workbench',
  'public-oss-release',
  'bug-fix-forensics',
  'formal-proof-sync',
  'harness-ablation-audit',
  'stack-shipping-and-release',
]);

const HIGH_IMPACT_INDEPENDENT = new Set([
  'schema-ledger-change',
  'praxis-rule-change',
  'erp-connector-sync',
  'stack-shipping-and-release',
]);

const MUTATION_REQUIRED = new Set([
  'schema-ledger-change',
  'praxis-rule-change',
  'formal-proof-sync',
]);

const VALID_STATUS = new Set(['PASS', 'FAIL', 'SKIPPED', 'UNVERIFIED']);

export function validateReceipt(receipt) {
  const errors = [];
  if (!receipt || typeof receipt !== 'object' || Array.isArray(receipt)) {
    return ['receipt must be a JSON object'];
  }

  if (receipt.schema !== 'jx.proof_receipt.v1') {
    errors.push(`schema must be "jx.proof_receipt.v1", got ${JSON.stringify(receipt.schema)}`);
  }
  if (typeof receipt.repo !== 'string' || receipt.repo.trim().length < 3) {
    errors.push('repo must be a non-empty string');
  }
  if (typeof receipt.commit_sha !== 'string' || !/^[0-9a-f]{7,40}$/.test(receipt.commit_sha)) {
    errors.push('commit_sha must be 7-40 lowercase hex chars');
  }
  if (!VALID_PLAYBOOKS.has(receipt.playbook)) {
    errors.push(`unknown playbook: ${JSON.stringify(receipt.playbook)}`);
  }

  if (!Array.isArray(receipt.principles_applied) || receipt.principles_applied.length === 0) {
    errors.push('principles_applied must contain at least one cited principle');
  } else {
    for (const [idx, p] of receipt.principles_applied.entries()) {
      if (!p || typeof p.id !== 'string' || p.id.trim().length < 3) {
        errors.push(`principles_applied[${idx}].id is required`);
      }
      if (!p || typeof p.decision_changed !== 'string' || p.decision_changed.trim().length < 5) {
        errors.push(`principles_applied[${idx}].decision_changed must explain the concrete choice`);
      }
    }
  }

  if (!receipt.gates || typeof receipt.gates !== 'object' || Array.isArray(receipt.gates)) {
    errors.push('gates must be an object');
  }

  const delta = receipt.scaffolding_debt_delta;
  if (
    !delta ||
    !Number.isInteger(delta.added) ||
    delta.added < 0 ||
    !Number.isInteger(delta.retired) ||
    delta.retired < 0
  ) {
    errors.push('scaffolding_debt_delta must have non-negative integer added and retired');
  }

  const verifier = receipt.verifier;
  if (
    !verifier ||
    typeof verifier.independent_from_author !== 'boolean' ||
    typeof verifier.model !== 'string' ||
    verifier.model.trim().length < 2
  ) {
    errors.push('verifier must specify boolean independent_from_author and non-empty model');
  }

  if (!['PASS', 'PASS+NOTES', 'FAIL'].includes(receipt.verdict)) {
    errors.push(`verdict must be PASS, PASS+NOTES, or FAIL, got ${JSON.stringify(receipt.verdict)}`);
  }

  const isPassing = receipt.verdict === 'PASS' || receipt.verdict === 'PASS+NOTES';
  if (receipt.gates && typeof receipt.gates === 'object') {
    for (const [k, v] of Object.entries(receipt.gates)) {
      const status = typeof v === 'string' ? v : v?.status;
      if (!VALID_STATUS.has(status)) {
        errors.push(`gates.${k} has invalid status: ${JSON.stringify(status)}`);
      }
      if (isPassing && status === 'FAIL') {
        errors.push(`verdict cannot be ${receipt.verdict} when gates.${k} is FAIL`);
      }
    }

    if (isPassing && HIGH_IMPACT_INDEPENDENT.has(receipt.playbook) && verifier?.independent_from_author !== true) {
      errors.push(`playbook ${receipt.playbook} requires verifier.independent_from_author === true`);
    }

    if (isPassing && MUTATION_REQUIRED.has(receipt.playbook)) {
      const mp = receipt.gates.mutation_proof;
      if (!mp || mp.status !== 'PASS' || !mp.injected_break?.trim() || !mp.caught_by?.trim()) {
        errors.push(`playbook ${receipt.playbook} requires gates.mutation_proof {status:"PASS", injected_break, caught_by}`);
      }
    }

    if (isPassing && receipt.playbook === 'shopfloor-feature') {
      const noAi = typeof receipt.gates.no_ai_fallback === 'string'
        ? receipt.gates.no_ai_fallback
        : receipt.gates.no_ai_fallback?.status;
      if (noAi !== 'PASS') {
        errors.push('shopfloor-feature requires gates.no_ai_fallback === "PASS"');
      }
    }
  }

  return errors;
}

export function buildTemplate(playbook = 'schema-ledger-change') {
  return {
    schema: 'jx.proof_receipt.v1',
    repo: 'jiaxu-ai/jiaxu',
    commit_sha: '0000000',
    playbook,
    principles_applied: [
      { id: 'principle-prove-it-works', decision_changed: 'Ran real target verification before reporting done' },
    ],
    gates: {
      static_and_hygiene: 'PASS',
      unit_and_race: 'PASS',
      mutation_proof: {
        status: 'PASS',
        injected_break: 'describe deliberate break',
        caught_by: 'exact failing test or check name',
      },
      ...(playbook === 'shopfloor-feature' ? { no_ai_fallback: 'PASS' } : {}),
    },
    scaffolding_debt_delta: { added: 0, retired: 0 },
    verifier: { independent_from_author: true, model: 'independent-verifier' },
    verdict: 'PASS',
  };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args[0] === '--template') {
    console.log(JSON.stringify(buildTemplate(args[1] ?? 'schema-ledger-change'), null, 2));
    process.exit(0);
  }
  if (args[0] === '--verify' && args[1]) {
    const file = resolve(args[1]);
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    const errors = validateReceipt(parsed);
    if (errors.length === 0) {
      console.log(`[OK] valid proof receipt (${parsed.playbook}, verdict=${parsed.verdict})`);
      process.exit(0);
    }
    for (const e of errors) console.error(`[FAIL] ${e}`);
    process.exit(1);
  }
  console.log('Usage: jx-proof-receipt.mjs --verify <file.json> | --template [playbook]');
  process.exit(2);
}

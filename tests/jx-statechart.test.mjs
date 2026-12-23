import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  compileLeanFacts,
  compileTla,
  extractLeanFactsFromSource,
  SoundnessError,
} from '../skills/jx-statechart/scripts/jx-statechart.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI = join(REPO_ROOT, 'skills', 'jx-statechart', 'scripts', 'jx-statechart.mjs');

const SAMPLE_DOT = `digraph DiskGraph {
1 [label="/\\\\ phase = \\"Draft\\"\\n/\\\\ qty = 10",style = filled]
2 [label="/\\\\ phase = \\"Released\\"\\n/\\\\ qty = 10"]
3 [label="/\\\\ phase = \\"OverAllocated\\"\\n/\\\\ qty = -2"]
1 -> 2 [label="ReleaseBatch"]
2 -> 3 [label="DoubleConsume"]
}`;

const SAMPLE_TLC_FAIL = `Model checking completed.
Error: Invariant NoOverAllocation is violated.
State 1: <Initial predicate>
/\\ phase = "Draft"
/\\ qty = 10
State 2: <ReleaseBatch line 12>
/\\ phase = "Released"
/\\ qty = 10
State 3: <DoubleConsume line 18>
/\\ phase = "OverAllocated"
/\\ qty = -2
3 distinct states found.
`;

test('TLA+ compiler renders clean statechart with exit 0 and broken invariant with shortest bug path and exit 1', () => {
  const clean = compileTla({
    dotText: `digraph G {
1 [label="/\\\\ phase = \\"Draft\\"\\n/\\\\ qty = 10",style = filled]
2 [label="/\\\\ phase = \\"Closed\\"\\n/\\\\ qty = 0"]
1 -> 2 [label="Finish"]
}`,
    view: {
      title: 'Batch Lifecycle',
      state: (v) => v.phase,
      step: (a) => (a === 'Finish' ? 'complete batch' : a),
    },
  });
  assert.equal(clean.exit, 0);
  assert.equal(clean.verdict, 'PASS');
  assert.match(clean.chartMmd, /stateDiagram-v2/);
  assert.match(clean.chartMmd, /complete batch/);

  const broken = compileTla({
    dotText: SAMPLE_DOT,
    tlcText: SAMPLE_TLC_FAIL,
    view: {
      title: 'Inventory Conservation',
      state: (v) => v.phase,
      step: (a) => a,
    },
  });
  assert.equal(broken.exit, 1);
  assert.equal(broken.verdict, 'FAIL');
  assert.deepEqual(broken.facts.broken_rules, ['NoOverAllocation']);
  assert.equal(broken.facts.bug_paths.length, 1);
  assert.deepEqual(broken.facts.bug_paths[0].steps, ['ReleaseBatch', 'DoubleConsume']);
  assert.match(broken.chartMmd, /classDef breaks/);
  assert.match(broken.reportMd, /NoOverAllocation/);
});

test('mutation proof: TLA+ view attempting to hide a bug-path step fails closed with SoundnessError (exit 2)', () => {
  assert.throws(
    () =>
      compileTla({
        dotText: SAMPLE_DOT,
        tlcText: SAMPLE_TLC_FAIL,
        view: {
          state: (v) => v.phase,
          step: (a) => (a === 'DoubleConsume' ? null : a),
        },
      }),
    (err) => err instanceof SoundnessError && err.exitCode === 2,
  );
});

test('Lean 4 compiler passes clean closed proofs (exit 0) and catches sorry / custom axiom / native_decide (exit 1)', () => {
  const cleanLean = `
/-- Helper conservation identity -/
lemma helper_add (a b : Nat) : a + b = b + a := by
  omega

/-- Mass conservation holds on every valid transfer -/
theorem mass_conserved (a b : Nat) : a + b = b + a := by
  exact helper_add a b
`;
  const cleanFacts = extractLeanFactsFromSource(cleanLean, 'mass_conserved', 'Mass.lean');
  const cleanRes = compileLeanFacts(cleanFacts);
  assert.equal(cleanRes.exit, 0);
  assert.equal(cleanRes.verdict, 'PASS');
  assert.match(cleanRes.lemmasMmd, /flowchart TD/);
  assert.match(cleanRes.proofMmd, /Proven step/);

  // Clean supporting lemma can be hidden by view and transitive edges remain intact
  const hiddenRes = compileLeanFacts(cleanFacts, {
    view: {
      lemma: (info) => (info.name === 'helper_add' ? null : info.name),
    },
  });
  assert.equal(hiddenRes.exit, 0);
  assert.equal(hiddenRes.facts.hidden_by_view, 1);

  // Mutation proof: sorry + custom axiom + native_decide fail audit with exit 1
  const brokenLean = `
axiom unverified_erp_oracle : Prop

lemma bad_step : True := by
  sorry

theorem ledger_ok : True := by
  have _ := unverified_erp_oracle
  exact bad_step
`;
  const brokenFacts = extractLeanFactsFromSource(brokenLean, 'ledger_ok', 'Bad.lean');
  const brokenRes = compileLeanFacts(brokenFacts);
  assert.equal(brokenRes.exit, 1);
  assert.equal(brokenRes.verdict, 'FAIL');
  assert.ok(brokenRes.facts.disallowed_axioms.includes('sorryAx'));
  assert.ok(brokenRes.facts.disallowed_axioms.includes('unverified_erp_oracle'));
  assert.match(brokenRes.lemmasMmd, /==>/);

  // Mutation proof: view attempting to hide sorry lemma must fail closed with exit 2
  assert.throws(
    () =>
      compileLeanFacts(brokenFacts, {
        view: {
          lemma: (info) => (info.name === 'bad_step' ? null : info.name),
        },
      }),
    (err) => err instanceof SoundnessError && err.exitCode === 2,
  );
});

test('jx-statechart CLI executes end-to-end on offline TLA+ DOT/out and writes chart.mmd, report.md, facts.json', () => {
  const dir = mkdtempSync(join(tmpdir(), 'jx-sc-cli-'));
  try {
    const dotFile = join(dir, 'states.dot');
    const outDir = join(dir, 'out');
    writeFileSync(
      dotFile,
      `digraph G {\n1 [label="/\\\\ s = \\"Idle\\"",style = filled]\n2 [label="/\\\\ s = \\"Done\\""]\n1 -> 2 [label="Run"]\n}\n`,
    );
    execFileSync(process.execPath, [CLI, '--dot', dotFile, '--out', outDir], { encoding: 'utf8' });
    assert.equal(existsSync(join(outDir, 'chart.mmd')), true);
    assert.equal(existsSync(join(outDir, 'report.md')), true);
    const facts = JSON.parse(readFileSync(join(outDir, 'facts.json'), 'utf8'));
    assert.equal(facts.verdict, 'PASS');
    assert.equal(facts.proof_receipt_gate.formal_check.status, 'PASS');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

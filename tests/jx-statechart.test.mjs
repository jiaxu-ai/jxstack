import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  compileLeanFacts,
  compileTla,
  extractLeanFactsFromSource,
  parseLeanAxiomProbeOutput,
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

const SAMPLE_TLC_OK = `TLC2 Version 2.18
Model checking completed. No error has been found.
2 distinct states found.
Finished in 00s
`;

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

test('TLA+ compiler emits PASS (exit 0) only with clean TLC completion evidence and FAIL (exit 1) on invariant break', () => {
  const clean = compileTla({
    dotText: `digraph G {
1 [label="/\\\\ phase = \\"Draft\\"\\n/\\\\ qty = 10",style = filled]
2 [label="/\\\\ phase = \\"Closed\\"\\n/\\\\ qty = 0"]
1 -> 2 [label="Finish"]
}`,
    tlcText: SAMPLE_TLC_OK,
    tlcExitCode: 0,
    view: {
      title: 'Batch Lifecycle',
      state: (v) => v.phase,
      step: (a) => (a === 'Finish' ? 'complete batch' : a),
    },
  });
  assert.equal(clean.exit, 0);
  assert.equal(clean.verdict, 'PASS');
  assert.equal(clean.facts.proof_receipt_gate.formal_check.status, 'PASS');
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
  assert.equal(broken.facts.proof_receipt_gate.formal_check.status, 'FAIL');
  assert.deepEqual(broken.facts.broken_rules, ['NoOverAllocation']);
  assert.equal(broken.facts.bug_paths.length, 1);
  assert.deepEqual(broken.facts.bug_paths[0].steps, ['ReleaseBatch', 'DoubleConsume']);
  assert.match(broken.chartMmd, /classDef breaks/);
  assert.match(broken.reportMd, /NoOverAllocation/);
});

test('P0 regression: TLC parse failure, non-zero crash, truncated log, and DOT-only input never emit PASS or exit 0', () => {
  const parseFail = compileTla({
    tlcText: 'Error: Parsing or semantic analysis failed.\n',
  });
  assert.equal(parseFail.exit, 2);
  assert.equal(parseFail.verdict, 'ERROR');
  assert.equal(parseFail.facts.proof_receipt_gate.formal_check.status, 'FAIL');
  assert.ok(parseFail.facts.checker_errors.some((e) => /Parsing or semantic analysis failed/.test(e)));

  const truncated = compileTla({
    tlcText: 'Computing initial states...\nFinished computing initial states: 1 distinct state generated.\n',
  });
  assert.equal(truncated.exit, 2);
  assert.equal(truncated.verdict, 'UNVERIFIED');
  assert.equal(truncated.facts.proof_receipt_gate.formal_check.status, 'UNVERIFIED');

  const dotOnly = compileTla({
    dotText: `digraph G {\n1 [label="/\\\\ s = \\"Idle\\"",style = filled]\n2 [label="/\\\\ s = \\"Done\\""]\n1 -> 2 [label="Run"]\n}\n`,
  });
  assert.equal(dotOnly.exit, 2);
  assert.equal(dotOnly.verdict, 'UNVERIFIED');
  assert.equal(dotOnly.facts.proof_receipt_gate.formal_check.status, 'UNVERIFIED');
  assert.match(dotOnly.chartMmd, /stateDiagram-v2/);

  const nonZeroLive = compileTla({
    tlcText: SAMPLE_TLC_OK,
    tlcExitCode: 12,
  });
  assert.equal(nonZeroLive.exit, 2);
  assert.equal(nonZeroLive.verdict, 'ERROR');
  assert.equal(nonZeroLive.facts.proof_receipt_gate.formal_check.status, 'FAIL');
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

test('Lean 4 compiler requires kernel elaboration for PASS, catches bogus unelaborated proofs, and catches sorry / custom axiom', () => {
  const cleanLean = `
/-- Helper conservation identity -/
lemma helper_add (a b : Nat) : a + b = b + a := by
  omega

/-- Mass conservation holds on every valid transfer -/
theorem mass_conserved (a b : Nat) : a + b = b + a := by
  exact helper_add a b
`;
  const staticFacts = extractLeanFactsFromSource(cleanLean, 'mass_conserved', 'Mass.lean');
  // Static-only source scan must NOT emit PASS or exit 0
  const staticRes = compileLeanFacts(staticFacts);
  assert.equal(staticRes.exit, 2);
  assert.equal(staticRes.verdict, 'UNVERIFIED');
  assert.equal(staticRes.facts.proof_receipt_gate.formal_check.status, 'UNVERIFIED');
  assert.match(staticRes.lemmasMmd, /flowchart TD/);

  // Kernel-elaborated clean facts pass with exit 0
  const elabFacts = { ...staticFacts, elaborated: true };
  const cleanRes = compileLeanFacts(elabFacts);
  assert.equal(cleanRes.exit, 0);
  assert.equal(cleanRes.verdict, 'PASS');
  assert.equal(cleanRes.facts.proof_receipt_gate.formal_check.status, 'PASS');
  assert.match(cleanRes.proofMmd, /Proven step/);

  // Clean supporting lemma can be hidden by view and transitive edges remain intact
  const hiddenRes = compileLeanFacts(elabFacts, {
    view: {
      lemma: (info) => (info.name === 'helper_add' ? null : info.name),
    },
  });
  assert.equal(hiddenRes.exit, 0);
  assert.equal(hiddenRes.facts.hidden_by_view, 1);

  // P0 regression: bogus Lean proof (`theorem bogus : False := by exact True.intro`) never emits PASS
  const bogusFacts = extractLeanFactsFromSource('theorem bogus : False := by exact True.intro\n', 'bogus', 'Bogus.lean');
  const bogusRes = compileLeanFacts(bogusFacts);
  assert.notEqual(bogusRes.exit, 0);
  assert.notEqual(bogusRes.verdict, 'PASS');
  assert.notEqual(bogusRes.facts.proof_receipt_gate.formal_check.status, 'PASS');

  // Mutation proof: sorry + custom axiom fail audit with exit 1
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

test('P1 regression: offline Lean --facts rejects missing reachable deps and detects node-level sorryAx', () => {
  assert.throws(
    () =>
      compileLeanFacts({
        elaborated: true,
        target: 'a',
        nodes: { a: { deps: ['missing'] } },
      }),
    (err) => err instanceof SoundnessError && err.exitCode === 2 && /missing/.test(err.message),
  );

  const nodeSorry = compileLeanFacts({
    elaborated: true,
    target: 'a',
    nodes: { a: { deps: [], axioms: ['sorryAx'] } },
  });
  assert.equal(nodeSorry.exit, 1);
  assert.equal(nodeSorry.verdict, 'FAIL');
  assert.equal(nodeSorry.facts.proof_receipt_gate.formal_check.status, 'FAIL');
  assert.ok(nodeSorry.facts.disallowed_axioms.includes('sorryAx'));
});

test('jx-statechart CLI end-to-end: verified TLC exits 0, parse-error TLC exits 2, bogus Lean never exits 0', () => {
  const dir = mkdtempSync(join(tmpdir(), 'jx-sc-cli-'));
  try {
    const dotFile = join(dir, 'states.dot');
    const okOutFile = join(dir, 'tlc-ok.out');
    const errOutFile = join(dir, 'tlc-err.out');
    const bogusLeanFile = join(dir, 'Bogus.lean');

    writeFileSync(
      dotFile,
      `digraph G {\n1 [label="/\\\\ s = \\"Idle\\"",style = filled]\n2 [label="/\\\\ s = \\"Done\\""]\n1 -> 2 [label="Run"]\n}\n`,
    );
    writeFileSync(okOutFile, SAMPLE_TLC_OK);
    writeFileSync(errOutFile, 'Error: Parsing or semantic analysis failed.\n');
    writeFileSync(bogusLeanFile, 'theorem bogus : False := by exact True.intro\n');

    // 1. Clean TLC run -> exit 0, PASS
    const outOk = join(dir, 'out-ok');
    const rOk = spawnSync(process.execPath, [CLI, '--dot', dotFile, '--tlc-out', okOutFile, '--out', outOk], {
      encoding: 'utf8',
    });
    assert.equal(rOk.status, 0, rOk.stderr);
    assert.equal(existsSync(join(outOk, 'chart.mmd')), true);
    assert.equal(existsSync(join(outOk, 'report.md')), true);
    const okFacts = JSON.parse(readFileSync(join(outOk, 'facts.json'), 'utf8'));
    assert.equal(okFacts.verdict, 'PASS');
    assert.equal(okFacts.proof_receipt_gate.formal_check.status, 'PASS');

    // 2. Parse-failed TLC run -> exit 2, ERROR
    const outErr = join(dir, 'out-err');
    const rErr = spawnSync(process.execPath, [CLI, '--tlc-out', errOutFile, '--out', outErr], {
      encoding: 'utf8',
    });
    assert.equal(rErr.status, 2);
    const errFacts = JSON.parse(readFileSync(join(outErr, 'facts.json'), 'utf8'));
    assert.equal(errFacts.verdict, 'ERROR');
    assert.equal(errFacts.proof_receipt_gate.formal_check.status, 'FAIL');

    // 3. Bogus Lean file -> never exits 0 and never emits PASS
    const outBogus = join(dir, 'out-bogus');
    const rBogus = spawnSync(process.execPath, [CLI, bogusLeanFile, 'bogus', '--out', outBogus], {
      encoding: 'utf8',
    });
    assert.notEqual(rBogus.status, 0);
    const bogusFacts = JSON.parse(readFileSync(join(outBogus, 'facts.json'), 'utf8'));
    assert.notEqual(bogusFacts.verdict, 'PASS');
    assert.notEqual(bogusFacts.proof_receipt_gate.formal_check.status, 'PASS');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('P1 regression: TLC standard counterexample banner preserves trace, edges, and shortest bug path', () => {
  const tlcWithBanner = `TLC2 Version 2.18
Error: Invariant NoOverAllocation is violated.
Error: The behavior up to this point is:
State 1: <Initial predicate>
/\\ phase = "Draft"
/\\ qty = 10
State 2: <ReleaseBatch line 12, col 1 to line 14, col 20 of module Batch>
/\\ phase = "Released"
/\\ qty = 10
State 3: <DoubleConsume line 18, col 1 to line 20, col 20 of module Batch>
/\\ phase = "OverAllocated"
/\\ qty = -2
3 distinct states found.
Finished in 00s
`;

  for (const input of [
    { tlcText: tlcWithBanner },
    { dotText: SAMPLE_DOT, tlcText: tlcWithBanner },
  ]) {
    const res = compileTla({
      ...input,
      view: { state: (v) => v.phase, step: (a) => a },
    });
    assert.equal(res.exit, 1);
    assert.equal(res.verdict, 'FAIL');
    assert.deepEqual(res.facts.checker_errors, []);
    assert.deepEqual(res.facts.broken_rules, ['NoOverAllocation']);
    assert.equal(res.facts.bug_paths.length, 1);
    assert.deepEqual(res.facts.bug_paths[0].steps, ['ReleaseBatch', 'DoubleConsume']);
    assert.deepEqual(res.facts.bug_paths[0].states, ['Draft', 'Released', 'OverAllocated']);
    assert.match(res.chartMmd, /ReleaseBatch/);
    assert.match(res.chartMmd, /DoubleConsume/);
  }
});

test('P0 regression: Lean axiom parser binds strictly to exact target name, isolates probe markers, and rejects missing/ambiguous output', () => {
  // Multi-output without probe markers: must pick `ok`, not earlier `other`
  const multi = parseLeanAxiomProbeOutput(
    `other depends on axioms: [propext]\nok depends on axioms: [Imported.secret]\n`,
    'ok',
  );
  assert.equal(multi.ok, true);
  assert.deepEqual(multi.axioms, ['Imported.secret']);

  // Probe isolation ignores user-file `#print axioms ok` before probe markers
  const isolated = parseLeanAxiomProbeOutput(
    [
      `'ok' depends on axioms: [propext]`,
      '__BEGIN__',
      `'ok' depends on axioms: [Imported.secret]`,
      '__END__',
    ].join('\n'),
    'ok',
    { probeBegin: '__BEGIN__', probeEnd: '__END__' },
  );
  assert.equal(isolated.ok, true);
  assert.equal(isolated.isolated, true);
  assert.deepEqual(isolated.axioms, ['Imported.secret']);

  // Missing target output -> fail closed
  const missing = parseLeanAxiomProbeOutput(`'other' depends on axioms: [propext]\n`, 'ok');
  assert.equal(missing.ok, false);
  assert.ok(missing.errors[0].includes('exact target "ok"'));

  // Qualified name mismatch -> fail closed
  const mismatched = parseLeanAxiomProbeOutput(`'Other.ok' depends on axioms: [propext]\n`, 'ok');
  assert.equal(mismatched.ok, false);

  // Ambiguous duplicate unisolated entries -> fail closed
  const ambiguous = parseLeanAxiomProbeOutput(
    `'ok' depends on axioms: [propext]\n'ok' depends on axioms: [Imported.secret]\n`,
    'ok',
  );
  assert.equal(ambiguous.ok, false);
  assert.ok(ambiguous.errors[0].includes('Ambiguous'));

  // Namespace-qualified declaration resolution
  const nsFacts = extractLeanFactsFromSource(
    `namespace ERP\ntheorem ok : True := trivial\nend ERP\n`,
    'ok',
    'Erp.lean',
  );
  assert.equal(nsFacts.target, 'ERP.ok');
});

test('P0 regression: Lean silent exit 1, signal termination, and multi-#print-axioms target spoofing never emit PASS', () => {
  const dir = mkdtempSync(join(tmpdir(), 'jx-sc-lean-mock-'));
  try {
    const bogusLean = join(dir, 'Bogus.lean');
    const okLean = join(dir, 'Ok.lean');
    writeFileSync(bogusLean, 'theorem bogus : False := by exact True.intro\n');
    writeFileSync(okLean, 'theorem ok : True := trivial\n');

    const runWithMockLean = (name, scriptBody, leanFile, theorem) => {
      const binDir = join(dir, `bin-${name}`);
      const outDir = join(dir, `out-${name}`);
      mkdirSync(binDir, { recursive: true });
      const leanBin = join(binDir, 'lean');
      writeFileSync(leanBin, `#!/bin/sh\n${scriptBody}\n`);
      chmodSync(leanBin, 0o755);
      const env = { ...process.env, PATH: `${binDir}${delimiter}${process.env.PATH ?? ''}` };
      const res = spawnSync(process.execPath, [CLI, leanFile, theorem, '--out', outDir], {
        encoding: 'utf8',
        env,
      });
      const facts = JSON.parse(readFileSync(join(outDir, 'facts.json'), 'utf8'));
      const report = readFileSync(join(outDir, 'report.md'), 'utf8');
      return { res, facts, report };
    };

    // 1. Silent non-zero exit (exit 1, no stdout/stderr) -> must FAIL non-zero, never PASS
    const silent = runWithMockLean('silent', 'exit 1', bogusLean, 'bogus');
    assert.notEqual(silent.res.status, 0);
    assert.equal(silent.facts.verdict, 'FAIL');
    assert.equal(silent.facts.elaborated, false);
    assert.equal(silent.facts.proof_receipt_gate.formal_check.status, 'FAIL');
    assert.ok(silent.facts.errors.some((e) => /exited with non-zero status 1/i.test(e)));
    assert.match(silent.report, /non-zero status 1/i);

    // 2. Signal termination (SIGKILL) -> must FAIL non-zero and preserve signal reason
    const killed = runWithMockLean('signal', 'kill -9 $$', bogusLean, 'bogus');
    assert.notEqual(killed.res.status, 0);
    assert.equal(killed.facts.verdict, 'FAIL');
    assert.equal(killed.facts.elaborated, false);
    assert.equal(killed.facts.proof_receipt_gate.formal_check.status, 'FAIL');
    assert.ok(killed.facts.errors.some((e) => /signal SIGKILL/i.test(e)));

    // 3. Multi #print axioms output: `other` clean before `ok` with disallowed Imported.secret -> must FAIL
    const multiBad = runWithMockLean(
      'multi-bad',
      `printf "other depends on axioms: [propext]\\nok depends on axioms: [Imported.secret]\\n"`,
      okLean,
      'ok',
    );
    assert.equal(multiBad.res.status, 1);
    assert.equal(multiBad.facts.verdict, 'FAIL');
    assert.equal(multiBad.facts.proof_receipt_gate.formal_check.status, 'FAIL');
    assert.ok(multiBad.facts.disallowed_axioms.includes('Imported.secret'));

    // 4. Missing target output (only `other` reported) -> must FAIL (not certified)
    const missingTarget = runWithMockLean(
      'missing-target',
      `printf "other depends on axioms: [propext]\\n"`,
      okLean,
      'ok',
    );
    assert.notEqual(missingTarget.res.status, 0);
    assert.equal(missingTarget.facts.verdict, 'FAIL');
    assert.equal(missingTarget.facts.elaborated, false);

    // 5. Valid exact target output (exit 0 + clean axioms) -> PASS (exit 0)
    const cleanPass = runWithMockLean(
      'clean-pass',
      `printf "'other' depends on axioms: [Imported.secret]\\n'ok' depends on axioms: [propext]\\n"`,
      okLean,
      'ok',
    );
    assert.equal(cleanPass.res.status, 0, cleanPass.res.stderr);
    assert.equal(cleanPass.facts.verdict, 'PASS');
    assert.equal(cleanPass.facts.elaborated, true);
    assert.equal(cleanPass.facts.proof_receipt_gate.formal_check.status, 'PASS');
    assert.deepEqual(cleanPass.facts.axioms, ['propext']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

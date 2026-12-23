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

test('P0 regression: Lean axiom parser enforces unique ordered markers, binds exact full names, and supports apostrophes', () => {
  // Multi-output without marker requirement: must pick `ok`, not earlier `other`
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
    { probeBegin: '__BEGIN__', probeEnd: '__END__', requireMarkers: true },
  );
  assert.equal(isolated.ok, true);
  assert.equal(isolated.isolated, true);
  assert.deepEqual(isolated.axioms, ['Imported.secret']);

  // P0: missing start marker (e.g. early #exit), truncated end, duplicate markers, out-of-order markers MUST fail closed
  const missingBegin = parseLeanAxiomProbeOutput(
    `'pending' does not depend on any axioms\n`,
    'pending',
    { probeBegin: '__BEGIN__', probeEnd: '__END__', requireMarkers: true },
  );
  assert.equal(missingBegin.ok, false);
  assert.match(missingBegin.errors[0], /start marker missing/i);

  const missingEnd = parseLeanAxiomProbeOutput(
    `__BEGIN__\n'pending' does not depend on any axioms\n`,
    'pending',
    { probeBegin: '__BEGIN__', probeEnd: '__END__', requireMarkers: true },
  );
  assert.equal(missingEnd.ok, false);
  assert.match(missingEnd.errors[0], /truncated before end marker/i);

  const dupBegin = parseLeanAxiomProbeOutput(
    `__BEGIN__\n__BEGIN__\n'ok' does not depend on any axioms\n__END__\n`,
    'ok',
    { probeBegin: '__BEGIN__', probeEnd: '__END__', requireMarkers: true },
  );
  assert.equal(dupBegin.ok, false);
  assert.match(dupBegin.errors[0], /2 times/);

  const dupEnd = parseLeanAxiomProbeOutput(
    `__BEGIN__\n'ok' does not depend on any axioms\n__END__\n__END__\n`,
    'ok',
    { probeBegin: '__BEGIN__', probeEnd: '__END__', requireMarkers: true },
  );
  assert.equal(dupEnd.ok, false);
  assert.match(dupEnd.errors[0], /2 times/);

  const reversed = parseLeanAxiomProbeOutput(
    `__END__\n'ok' does not depend on any axioms\n__BEGIN__\n`,
    'ok',
    { probeBegin: '__BEGIN__', probeEnd: '__END__', requireMarkers: true },
  );
  assert.equal(reversed.ok, false);
  assert.match(reversed.errors[0], /out of order/i);

  // P1: Lean theorem names containing apostrophes (both with and without axioms)
  const primeNoAx = parseLeanAxiomProbeOutput(
    `__BEGIN__\n'ok'' does not depend on any axioms\n__END__\n`,
    "ok'",
    { probeBegin: '__BEGIN__', probeEnd: '__END__', requireMarkers: true },
  );
  assert.equal(primeNoAx.ok, true);
  assert.deepEqual(primeNoAx.axioms, []);

  const primeWithAx = parseLeanAxiomProbeOutput(
    `__BEGIN__\n'NS.ok'' depends on axioms: [propext, Classical.choice]\n__END__\n`,
    "NS.ok'",
    { probeBegin: '__BEGIN__', probeEnd: '__END__', requireMarkers: true },
  );
  assert.equal(primeWithAx.ok, true);
  assert.deepEqual(primeWithAx.axioms, ['propext', 'Classical.choice']);

  // Similar names must NOT cross-match (`ok` vs `ok'` vs `Other.ok'`)
  assert.equal(
    parseLeanAxiomProbeOutput(`__BEGIN__\n'ok' does not depend on any axioms\n__END__\n`, "ok'", {
      probeBegin: '__BEGIN__',
      probeEnd: '__END__',
      requireMarkers: true,
    }).ok,
    false,
  );
  assert.equal(
    parseLeanAxiomProbeOutput(`__BEGIN__\n'ok'' does not depend on any axioms\n__END__\n`, 'ok', {
      probeBegin: '__BEGIN__',
      probeEnd: '__END__',
      requireMarkers: true,
    }).ok,
    false,
  );
  assert.equal(
    parseLeanAxiomProbeOutput(`__BEGIN__\n'Other.ok'' does not depend on any axioms\n__END__\n`, "ok'", {
      probeBegin: '__BEGIN__',
      probeEnd: '__END__',
      requireMarkers: true,
    }).ok,
    false,
  );

  // Missing target output -> fail closed
  const missing = parseLeanAxiomProbeOutput(`'other' depends on axioms: [propext]\n`, 'ok');
  assert.equal(missing.ok, false);
  assert.ok(missing.errors[0].includes('exact target "ok"'));

  // Ambiguous duplicate unisolated entries -> fail closed
  const ambiguous = parseLeanAxiomProbeOutput(
    `'ok' depends on axioms: [propext]\n'ok' depends on axioms: [Imported.secret]\n`,
    'ok',
  );
  assert.equal(ambiguous.ok, false);
  assert.ok(ambiguous.errors[0].includes('Ambiguous'));

  // Namespace-qualified & apostrophe declaration resolution + accurate dep boundary (`ok'` vs `ok`)
  const nsFacts = extractLeanFactsFromSource(
    `namespace ERP\nlemma helper' : True := trivial\ntheorem ok : True := trivial\ntheorem ok' : True := by\n  exact helper'\nend ERP\n`,
    "ok'",
    'Erp.lean',
  );
  assert.equal(nsFacts.target, "ERP.ok'");
  assert.deepEqual(nsFacts.nodes["ERP.ok'"].deps, ["ERP.helper'"]);
});

test('P0/P1 regression: Lean silent exit, signal kill, early #exit spoofing, multi-axiom spoofing, and apostrophe theorems via CLI', () => {
  const dir = mkdtempSync(join(tmpdir(), 'jx-sc-lean-mock-'));
  try {
    const bogusLean = join(dir, 'Bogus.lean');
    const okLean = join(dir, 'Ok.lean');
    const primeLean = join(dir, 'Prime.lean');
    const earlyExitLean = join(dir, 'EarlyExit.lean');
    writeFileSync(bogusLean, 'theorem bogus : False := by exact True.intro\n');
    writeFileSync(okLean, 'theorem ok : True := trivial\n');
    writeFileSync(primeLean, "theorem ok' : True := by trivial\n");
    writeFileSync(
      earlyExitLean,
      [
        `#eval IO.println "'pending' does not depend on any axioms"`,
        '#exit',
        'theorem pending : False := by exact True.intro',
        '',
      ].join('\n'),
    );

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

    // Helper snippet that extracts the real random begin/end probe markers written into "$1"
    const extractMarkersSh = `
BEGIN_MARK=$(sed -n 's/.*_root_\\.IO\\.println "\\(__JX_AXIOM_PROBE_BEGIN_[^"]*\\)".*/\\1/p' "$1")
END_MARK=$(sed -n 's/.*_root_\\.IO\\.println "\\(__JX_AXIOM_PROBE_END_[^"]*\\)".*/\\1/p' "$1")
`;

    // 1. P0: #exit before target & appended probe -> mock prints spoofed line and exits 0 without probe markers -> MUST FAIL
    const earlyExit = runWithMockLean(
      'early-exit',
      `printf "'pending' does not depend on any axioms\\n"\nexit 0`,
      earlyExitLean,
      'pending',
    );
    assert.notEqual(earlyExit.res.status, 0);
    assert.equal(earlyExit.facts.verdict, 'FAIL');
    assert.equal(earlyExit.facts.elaborated, false);
    assert.equal(earlyExit.facts.proof_receipt_gate.formal_check.status, 'FAIL');
    assert.ok(earlyExit.facts.errors.some((e) => /start marker missing/i.test(e)));

    // 2. Silent non-zero exit (exit 1, no stdout/stderr) -> must FAIL non-zero, never PASS
    const silent = runWithMockLean('silent', 'exit 1', bogusLean, 'bogus');
    assert.notEqual(silent.res.status, 0);
    assert.equal(silent.facts.verdict, 'FAIL');
    assert.equal(silent.facts.elaborated, false);
    assert.equal(silent.facts.proof_receipt_gate.formal_check.status, 'FAIL');
    assert.ok(silent.facts.errors.some((e) => /exited with non-zero status 1/i.test(e)));
    assert.match(silent.report, /non-zero status 1/i);

    // 3. Signal termination (SIGKILL) -> must FAIL non-zero and preserve signal reason
    const killed = runWithMockLean('signal', 'kill -9 $$', bogusLean, 'bogus');
    assert.notEqual(killed.res.status, 0);
    assert.equal(killed.facts.verdict, 'FAIL');
    assert.equal(killed.facts.elaborated, false);
    assert.equal(killed.facts.proof_receipt_gate.formal_check.status, 'FAIL');
    assert.ok(killed.facts.errors.some((e) => /signal SIGKILL/i.test(e)));

    // 4. Multi #print axioms output with real probe markers: `other` clean before probe, `ok` has Imported.secret inside probe -> FAIL
    const multiBad = runWithMockLean(
      'multi-bad',
      `${extractMarkersSh}
printf "'other' depends on axioms: [propext]\\n%s\\n'ok' depends on axioms: [Imported.secret]\\n%s\\n" "$BEGIN_MARK" "$END_MARK"`,
      okLean,
      'ok',
    );
    assert.equal(multiBad.res.status, 1);
    assert.equal(multiBad.facts.verdict, 'FAIL');
    assert.equal(multiBad.facts.proof_receipt_gate.formal_check.status, 'FAIL');
    assert.ok(multiBad.facts.disallowed_axioms.includes('Imported.secret'));

    // 5. Missing target inside probe (only `other` reported) -> must FAIL (not certified)
    const missingTarget = runWithMockLean(
      'missing-target',
      `${extractMarkersSh}
printf "%s\\n'other' depends on axioms: [propext]\\n%s\\n" "$BEGIN_MARK" "$END_MARK"`,
      okLean,
      'ok',
    );
    assert.notEqual(missingTarget.res.status, 0);
    assert.equal(missingTarget.facts.verdict, 'FAIL');
    assert.equal(missingTarget.facts.elaborated, false);

    // 6. Valid exact target output inside real probe markers -> PASS (exit 0)
    const cleanPass = runWithMockLean(
      'clean-pass',
      `${extractMarkersSh}
printf "'other' depends on axioms: [Imported.secret]\\n%s\\n'ok' depends on axioms: [propext]\\n%s\\n" "$BEGIN_MARK" "$END_MARK"`,
      okLean,
      'ok',
    );
    assert.equal(cleanPass.res.status, 0, cleanPass.res.stderr);
    assert.equal(cleanPass.facts.verdict, 'PASS');
    assert.equal(cleanPass.facts.elaborated, true);
    assert.equal(cleanPass.facts.proof_receipt_gate.formal_check.status, 'PASS');
    assert.deepEqual(cleanPass.facts.axioms, ['propext']);

    // 7. P1: Theorem with apostrophe (`theorem ok' : True := by trivial`) with real Lean 4 output `'ok'' does not depend on any axioms` -> PASS
    const primePass = runWithMockLean(
      'prime-pass',
      `${extractMarkersSh}
printf "%s\\n'ok'' does not depend on any axioms\\n%s\\n" "$BEGIN_MARK" "$END_MARK"`,
      primeLean,
      "ok'",
    );
    assert.equal(primePass.res.status, 0, primePass.res.stderr);
    assert.equal(primePass.facts.verdict, 'PASS');
    assert.equal(primePass.facts.elaborated, true);
    assert.equal(primePass.facts.proof_receipt_gate.formal_check.status, 'PASS');
    assert.deepEqual(primePass.facts.axioms, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('P1 regression: live TLC passes -dump dot,actionlabels on both tlc & java paths, and offline empty-label DOT backfills trace actions', () => {
  const counterTlcOut = `TLC2 Version 2.18
Error: Invariant Lt2 is violated.
Error: The behavior up to this point is:
State 1: <Initial predicate>
x = 0
State 2: <Advance line 8, col 1 to line 9, col 12 of module Counter>
x = 1
State 3: <Advance line 8, col 1 to line 9, col 12 of module Counter>
x = 2
3 distinct states found.
Finished in 00s
`;

  // 1. Offline DOT with empty labels AND with omitted label attributes -> MUST backfill ["Advance", "Advance"] in both facts and report
  const dotEmptyLabels = `digraph DiskGraph {
1 [label="x = 0",style = filled]
2 [label="x = 1"]
3 [label="x = 2"]
1 -> 2 [label="",color="black"]
2 -> 3 [label="",color="black"]
}`;
  const dotNoLabels = `digraph DiskGraph {
1 [label="x = 0",style = filled]
2 [label="x = 1"]
3 [label="x = 2"]
1 -> 2 [color="black"];
2 -> 3;
}`;

  for (const dotText of [dotEmptyLabels, dotNoLabels]) {
    const res = compileTla({ dotText, tlcText: counterTlcOut });
    assert.equal(res.exit, 1);
    assert.equal(res.verdict, 'FAIL');
    assert.deepEqual(res.facts.bug_paths[0].steps, ['Advance', 'Advance']);
    assert.equal((res.reportMd.match(/`Advance`/g) ?? []).length, 2);
    assert.doesNotMatch(res.reportMd, /``/);
    assert.match(res.chartMmd, /: Advance/);
  }

  // 2. Live CLI via both `tlc` binary and `java` + `TLC_JAR` -> MUST pass `-dump dot,actionlabels` and preserve ["Advance", "Advance"]
  const dir = mkdtempSync(join(tmpdir(), 'jx-sc-tlc-live-'));
  try {
    const specFile = join(dir, 'Counter.tla');
    const fakeJar = join(dir, 'tla2tools.jar');
    writeFileSync(specFile, '---- MODULE Counter ----\n====\n');
    writeFileSync(fakeJar, 'placeholder');

    const mockBody = `#!/bin/sh
DUMP_FMT=""
DUMP_FILE=""
while [ $# -gt 0 ]; do
  if [ "$1" = "-dump" ]; then
    DUMP_FMT="$2"
    DUMP_FILE="$3"
    shift 3
    continue
  fi
  shift
done
if [ "$DUMP_FMT" != "dot,actionlabels" ]; then
  echo "Error: expected -dump dot,actionlabels but got '$DUMP_FMT'" >&2
  exit 2
fi
cat > "$DUMP_FILE" <<'DOT'
digraph DiskGraph {
1 [label="x = 0",style = filled]
2 [label="x = 1"]
3 [label="x = 2"]
1 -> 2 [label="Advance",color="black"]
2 -> 3 [label="Advance",color="black"]
}
DOT
cat <<'OUT'
${counterTlcOut.trim()}
OUT
exit 12
`;

    // 2a. `tlc` invocation path
    const binTlc = join(dir, 'bin-tlc');
    const outTlc = join(dir, 'out-tlc');
    mkdirSync(binTlc, { recursive: true });
    writeFileSync(join(binTlc, 'tlc'), mockBody);
    chmodSync(join(binTlc, 'tlc'), 0o755);
    const envTlc = { ...process.env, PATH: `${binTlc}${delimiter}${process.env.PATH ?? ''}` };
    delete envTlc.TLC_JAR;
    const rTlc = spawnSync(process.execPath, [CLI, specFile, '--out', outTlc], { encoding: 'utf8', env: envTlc });
    assert.equal(rTlc.status, 1, rTlc.stderr);
    const factsTlc = JSON.parse(readFileSync(join(outTlc, 'facts.json'), 'utf8'));
    const reportTlc = readFileSync(join(outTlc, 'report.md'), 'utf8');
    assert.deepEqual(factsTlc.bug_paths[0].steps, ['Advance', 'Advance']);
    assert.equal((reportTlc.match(/`Advance`/g) ?? []).length, 2);

    // 2b. `java -cp $TLC_JAR tlc2.TLC` invocation path
    const binJava = join(dir, 'bin-java');
    const outJava = join(dir, 'out-java');
    mkdirSync(binJava, { recursive: true });
    writeFileSync(join(binJava, 'java'), mockBody);
    chmodSync(join(binJava, 'java'), 0o755);
    const envJava = {
      ...process.env,
      TLC_JAR: fakeJar,
      PATH: `${binJava}${delimiter}${process.env.PATH ?? ''}`,
    };
    const rJava = spawnSync(process.execPath, [CLI, specFile, '--out', outJava], { encoding: 'utf8', env: envJava });
    assert.equal(rJava.status, 1, rJava.stderr);
    const factsJava = JSON.parse(readFileSync(join(outJava, 'facts.json'), 'utf8'));
    const reportJava = readFileSync(join(outJava, 'report.md'), 'utf8');
    assert.deepEqual(factsJava.bug_paths[0].steps, ['Advance', 'Advance']);
    assert.equal((reportJava.match(/`Advance`/g) ?? []).length, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

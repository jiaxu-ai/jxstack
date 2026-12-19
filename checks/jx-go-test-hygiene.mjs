#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

export function scanGoTestFile(relPath, text) {
  const findings = [];
  const lines = text.split(/\r?\n/);

  // 1. Raw TRUNCATE in *_test.go outside internal/testdb helper package
  const isTestdbHelper = /(?:^|\/)internal\/testdb\//.test(relPath);
  if (!isTestdbHelper) {
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (/^\s*\/\//.test(line)) continue;
      if (/\bTRUNCATE\s+(?:TABLE\s+)?[a-zA-Z_"]/i.test(line) && !/testdb\.Truncate\s*\(/.test(line)) {
        findings.push({
          path: relPath,
          line: i + 1,
          rule: 'raw-truncate',
          detail: 'raw TRUNCATE in Go test locks DB globally; use testdb.Truncate(ctx, pool, ...)',
        });
      }
    }
  }

  // 2. Top-level func TestXxx(t *testing.T) missing t.Parallel() (unless t.Setenv or //jx:no-parallel)
  const testFnRe = /^func\s+(Test[A-Za-z0-9_]+)\s*\(\s*([a-zA-Z_][a-zA-Z0-9_]*)\s+\*testing\.T\s*\)\s*\{/;
  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(testFnRe);
    if (!m) continue;
    const [, fnName, tVar] = m;

    // Look for explicit opt-out comment right above function
    const prevComment = lines.slice(Math.max(0, i - 3), i).join('\n');
    if (/\/\/\s*jx:no-parallel\b/.test(prevComment)) continue;

    // Collect function body by brace depth
    let depth = 0;
    let end = i;
    for (let j = i; j < lines.length; j += 1) {
      for (const ch of lines[j]) {
        if (ch === '{') depth += 1;
        else if (ch === '}') depth -= 1;
      }
      end = j;
      if (depth === 0) break;
    }
    const body = lines.slice(i, end + 1).join('\n');
    const usesSetenv = new RegExp(`\\b${tVar}\\.Setenv\\s*\\(`).test(body);
    const usesChdir = new RegExp(`\\b${tVar}\\.Chdir\\s*\\(`).test(body);
    const hasParallel = new RegExp(`\\b${tVar}\\.Parallel\\s*\\(`).test(body);
    if (!usesSetenv && !usesChdir && !hasParallel) {
      findings.push({
        path: relPath,
        line: i + 1,
        rule: 'missing-t-parallel',
        symbol: fnName,
        detail: `${fnName} lacks ${tVar}.Parallel() (add ${tVar}.Parallel() or //jx:no-parallel <reason>)`,
      });
    }
  }

  return findings;
}

export function scanSingleBaseline(migrationsDir, repoRoot) {
  if (!existsSync(migrationsDir)) return [];
  const findings = [];
  for (const name of readdirSync(migrationsDir)) {
    if (!name.endsWith('.sql')) continue;
    if (name !== '00001_baseline.sql') {
      findings.push({
        path: relative(repoRoot, resolve(migrationsDir, name)),
        line: 1,
        rule: 'premature-migration',
        detail: `only 00001_baseline.sql is allowed pre-launch; found ${name}`,
      });
    }
  }
  return findings;
}

export function scanGoRepo(root, options = {}) {
  const findings = [];
  const output = execFileSync('git', ['-C', root, 'ls-files', '-z', '*_test.go'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });

  for (const relPath of output.split('\0').filter(Boolean)) {
    const absPath = resolve(root, relPath);
    if (!existsSync(absPath) || !lstatSync(absPath).isFile()) continue;
    const text = readFileSync(absPath, 'utf8');
    findings.push(...scanGoTestFile(relPath, text));
  }

  if (options.singleBaselineDir) {
    findings.push(...scanSingleBaseline(resolve(root, options.singleBaselineDir), root));
  }
  return findings;
}

export function applyGoRatchet(findings, ratchetData) {
  const keyOf = (f) => `${f.path}::${f.rule}::${f.symbol ?? f.line}`;
  const actualCounts = new Map();
  for (const f of findings) {
    const k = keyOf(f);
    actualCounts.set(k, (actualCounts.get(k) ?? 0) + 1);
  }
  const expected = ratchetData?.entries ?? {};
  const added = [];
  const stale = [];
  for (const [k, count] of actualCounts.entries()) {
    const exp = expected[k] ?? 0;
    if (count > exp) added.push({ key: k, expected: exp, actual: count });
  }
  for (const [k, exp] of Object.entries(expected)) {
    const actual = actualCounts.get(k) ?? 0;
    if (actual < exp) stale.push({ key: k, expected: exp, actual });
  }
  return { ok: added.length === 0 && stale.length === 0, added, stale };
}

function parseArgs(argv) {
  const opts = { root: process.cwd(), json: false, writeRatchet: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--root') opts.root = resolve(argv[++i]);
    else if (a === '--single-baseline') opts.singleBaselineDir = argv[++i];
    else if (a === '--ratchet') opts.ratchetPath = resolve(argv[++i]);
    else if (a === '--write-ratchet') opts.writeRatchet = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') {
      console.log('Usage: jx-go-test-hygiene.mjs [--root DIR] [--single-baseline REL_MIGRATIONS_DIR] [--ratchet FILE] [--write-ratchet] [--json]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  return opts;
}

if (import.meta.main) {
  const opts = parseArgs(process.argv.slice(2));
  const findings = scanGoRepo(opts.root, { singleBaselineDir: opts.singleBaselineDir });

  if (opts.writeRatchet) {
    if (!opts.ratchetPath) throw new Error('--write-ratchet requires --ratchet <file>');
    const entries = {};
    for (const f of findings) {
      const k = `${f.path}::${f.rule}::${f.symbol ?? f.line}`;
      entries[k] = (entries[k] ?? 0) + 1;
    }
    const sorted = Object.fromEntries(Object.entries(entries).sort(([a], [b]) => a.localeCompare(b)));
    writeFileSync(opts.ratchetPath, `${JSON.stringify({ schema: 'jx.go_test_hygiene_ratchet.v1', entries: sorted }, null, 2)}\n`);
    console.log(`Wrote Go test hygiene ratchet (${Object.keys(sorted).length} entries) to ${opts.ratchetPath}`);
    process.exit(0);
  }

  if (opts.ratchetPath) {
    const ratchet = JSON.parse(readFileSync(opts.ratchetPath, 'utf8'));
    const diff = applyGoRatchet(findings, ratchet);
    if (opts.json) {
      console.log(JSON.stringify({ total: findings.length, ok: diff.ok, added: diff.added, stale: diff.stale }, null, 2));
    } else if (diff.ok) {
      console.log(`[OK] jx-go-test-hygiene: matches ratchet (${findings.length} legacy entries, 0 new)`);
    } else {
      for (const a of diff.added) console.error(`[FAIL] NEW Go test hygiene violation: ${a.key}`);
      for (const s of diff.stale) console.error(`[FAIL] STALE ratchet entry (shrink ratchet!): ${s.key}`);
    }
    process.exit(diff.ok ? 0 : 1);
  }

  if (opts.json) {
    console.log(JSON.stringify({ total: findings.length, ok: findings.length === 0, findings }, null, 2));
  } else if (findings.length === 0) {
    console.log('[OK] jx-go-test-hygiene: 0 violations');
  } else {
    for (const f of findings) console.error(`[FAIL] ${f.path}:${f.line} [${f.rule}] ${f.detail}`);
  }
  process.exit(findings.length === 0 ? 0 : 1);
}

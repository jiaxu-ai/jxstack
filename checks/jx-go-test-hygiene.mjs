#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

const LOG_OR_ERR_CALLEE_RE =
  /(?:^|\.)(?:Fatalf?|Errorf?|Logf?|Skipf?|Panicf?|Printf?|Print|Println|New)$/;
const SQL_EXEC_CALLEE_RE =
  /(?:^|\.)(?:Exec|ExecContext|Query|QueryContext|QueryRow|QueryRowContext|MustExec|Queue)$/;
const EXPLICIT_TRUNCATE_SQL_RE =
  /(?:^|[;\r\n\s])truncate\s+(?:table\s+|only\s+)(?:%[a-z]|"?[a-zA-Z_][a-zA-Z0-9_]*?"?(?:\."?[a-zA-Z_][a-zA-Z0-9_]*?"?)?)/i;
const UPPER_TRUNCATE_RE =
  /(?:^|[;\r\n\s])TRUNCATE\s+(?:TABLE\s+)?(?:ONLY\s+)?(?:%[a-z]|"?[a-zA-Z_][a-zA-Z0-9_]*?"?(?:\."?[a-zA-Z_][a-zA-Z0-9_]*?"?)?)/;
const ANY_CASE_TRUNCATE_SQL_RE =
  /(?:^|[;\r\n\s])truncate\s+(?:table\s+|only\s+|%[a-z]|[a-zA-Z_"][a-zA-Z0-9_"]*\.[a-zA-Z_"]|[a-zA-Z_"][a-zA-Z0-9_"]*\s*(?:,|;|restart|continue|cascade|restrict|$))/i;

function tokenizeGo(text) {
  const tokens = [];
  let i = 0;
  let line = 1;
  const n = text.length;

  while (i < n) {
    const ch = text[i];
    const next = text[i + 1];

    if (ch === '\n') {
      line += 1;
      i += 1;
      continue;
    }
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      i += 1;
      continue;
    }

    // Line comment
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < n && text[i] !== '\n') i += 1;
      continue;
    }
    // Block comment
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(text[i] === '*' && text[i + 1] === '/')) {
        if (text[i] === '\n') line += 1;
        i += 1;
      }
      i += 2;
      continue;
    }
    // Raw backtick string
    if (ch === '`') {
      const startLine = line;
      i += 1;
      const start = i;
      while (i < n && text[i] !== '`') {
        if (text[i] === '\n') line += 1;
        i += 1;
      }
      tokens.push({ type: 'string', value: text.slice(start, i), line: startLine, endLine: line });
      i += 1;
      continue;
    }
    // Interpreted double-quoted string
    if (ch === '"') {
      const startLine = line;
      i += 1;
      const start = i;
      while (i < n && text[i] !== '"') {
        if (text[i] === '\\' && i + 1 < n) {
          if (text[i + 1] === '\n') line += 1;
          i += 2;
          continue;
        }
        if (text[i] === '\n') line += 1;
        i += 1;
      }
      tokens.push({ type: 'string', value: text.slice(start, i), line: startLine, endLine: line });
      i += 1;
      continue;
    }
    // Rune literal
    if (ch === "'") {
      i += 1;
      while (i < n && text[i] !== "'") {
        if (text[i] === '\\' && i + 1 < n) {
          i += 2;
          continue;
        }
        if (text[i] === '\n') line += 1;
        i += 1;
      }
      i += 1;
      continue;
    }
    // Identifier
    if (/[a-zA-Z_]/.test(ch)) {
      const start = i;
      while (i < n && /[a-zA-Z0-9_]/.test(text[i])) i += 1;
      tokens.push({ type: 'ident', value: text.slice(start, i), line });
      continue;
    }
    // Single-char punctuation we care about
    tokens.push({ type: 'punct', value: ch, line });
    i += 1;
  }

  return tokens;
}

function resolveCalleeName(tokens, openParenIdx) {
  const parts = [];
  let k = openParenIdx - 1;
  while (k >= 0) {
    if (tokens[k].type === 'ident') {
      parts.unshift(tokens[k].value);
      k -= 1;
      if (k >= 0 && tokens[k].type === 'punct' && tokens[k].value === '.') {
        k -= 1;
        continue;
      }
      break;
    }
    break;
  }
  return parts.join('.');
}

function truncateLineOffset(strValue, matchIndex) {
  let offset = 0;
  for (let i = 0; i < matchIndex && i < strValue.length; i += 1) {
    if (strValue[i] === '\n') offset += 1;
  }
  return offset;
}

export function scanGoTestFile(relPath, text) {
  const findings = [];
  const lines = text.split(/\r?\n/);
  const tokens = tokenizeGo(text);

  // 1. Raw TRUNCATE in *_test.go outside internal/testdb helper package
  // Track enclosing call stack by paren depth so multi-line testdb.Truncate(...) is recognized accurately.
  const isTestdbHelper = /(?:^|\/)internal\/testdb\//.test(relPath);
  if (!isTestdbHelper) {
    const callStack = [];
    for (let idx = 0; idx < tokens.length; idx += 1) {
      const tok = tokens[idx];
      if (tok.type === 'punct' && tok.value === '(') {
        callStack.push(resolveCalleeName(tokens, idx));
        continue;
      }
      if (tok.type === 'punct' && tok.value === ')') {
        callStack.pop();
        continue;
      }
      if (tok.type !== 'string') continue;

      const inTestdbTruncate = callStack.some((callee) => callee === 'testdb.Truncate' || callee.endsWith('.testdb.Truncate'));
      if (inTestdbTruncate) continue;

      const inSqlExec = callStack.some((callee) => SQL_EXEC_CALLEE_RE.test(callee));
      const immediateCallee = callStack[callStack.length - 1] ?? '';
      if (!inSqlExec && LOG_OR_ERR_CALLEE_RE.test(immediateCallee)) continue;

      const match =
        EXPLICIT_TRUNCATE_SQL_RE.exec(tok.value) ||
        UPPER_TRUNCATE_RE.exec(tok.value) ||
        (inSqlExec ? ANY_CASE_TRUNCATE_SQL_RE.exec(tok.value) : null);
      if (match) {
        const hitLine = tok.line + truncateLineOffset(tok.value, match.index);
        findings.push({
          path: relPath,
          line: hitLine,
          rule: 'raw-truncate',
          detail: 'raw TRUNCATE in Go test locks DB globally; use testdb.Truncate(ctx, pool, ...)',
        });
      }
    }
  }

  // 2. Top-level func TestXxx(t *testing.T) missing t.Parallel() (unless t.Setenv, t.Chdir, or //jx:no-parallel)
  let topBraceDepth = 0;
  for (let idx = 0; idx < tokens.length; idx += 1) {
    const tok = tokens[idx];
    if (tok.type === 'punct' && tok.value === '{') {
      topBraceDepth += 1;
      continue;
    }
    if (tok.type === 'punct' && tok.value === '}') {
      topBraceDepth = Math.max(0, topBraceDepth - 1);
      continue;
    }

    // Match top-level: func TestXxx ( tVar * testing . T ) {
    if (
      topBraceDepth === 0 &&
      tok.type === 'ident' &&
      tok.value === 'func' &&
      tokens[idx + 1]?.type === 'ident' &&
      /^Test[A-Za-z0-9_]+$/.test(tokens[idx + 1].value) &&
      tokens[idx + 2]?.value === '(' &&
      tokens[idx + 3]?.type === 'ident' &&
      tokens[idx + 4]?.value === '*' &&
      tokens[idx + 5]?.value === 'testing' &&
      tokens[idx + 6]?.value === '.' &&
      tokens[idx + 7]?.value === 'T' &&
      tokens[idx + 8]?.value === ')' &&
      tokens[idx + 9]?.value === '{'
    ) {
      const fnName = tokens[idx + 1].value;
      const tVar = tokens[idx + 3].value;
      const fnLine = tok.line;

      // Collect body tokens using true brace depth (strings/comments already excluded)
      let depth = 0;
      let j = idx + 9;
      let hasParallel = false;
      let usesSetenvOrChdir = false;
      for (; j < tokens.length; j += 1) {
        const t = tokens[j];
        if (t.type === 'punct' && t.value === '{') depth += 1;
        else if (t.type === 'punct' && t.value === '}') depth -= 1;

        if (
          t.type === 'ident' &&
          t.value === tVar &&
          tokens[j + 1]?.value === '.' &&
          tokens[j + 2]?.type === 'ident' &&
          tokens[j + 3]?.value === '('
        ) {
          const method = tokens[j + 2].value;
          if (method === 'Parallel') hasParallel = true;
          if (method === 'Setenv' || method === 'Chdir') usesSetenvOrChdir = true;
        }
        if (depth === 0) break;
      }

      // Advance outer cursor past this function body
      idx = j;

      const prevComment = lines.slice(Math.max(0, fnLine - 4), fnLine - 1).join('\n');
      if (/\/\/\s*jx:no-parallel\b/.test(prevComment)) continue;

      if (!usesSetenvOrChdir && !hasParallel) {
        findings.push({
          path: relPath,
          line: fnLine,
          rule: 'missing-t-parallel',
          symbol: fnName,
          detail: `${fnName} lacks ${tVar}.Parallel() (add ${tVar}.Parallel() or //jx:no-parallel <reason>)`,
        });
      }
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

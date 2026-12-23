#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { isIPv4, isIPv6 } from 'node:net';
import { basename, resolve } from 'node:path';

const EXCLUDED_SEGMENTS_PUBLIC =
  /^(?:build|dist|coverage|node_modules|\.git|\.ssh|\.npmrc|\.env(?:\..+)?|\.DS_Store|id_rsa|id_ed25519)$/i;
const EXCLUDED_SEGMENTS_PRIVATE =
  /^(?:node_modules|\.git|\.ssh|\.npmrc|\.DS_Store|id_rsa|id_ed25519)$/i;

const FORBIDDEN_EXT_PUBLIC =
  /\.(?:tgz|tar|gz|zip|log|tsbuildinfo|pem|key|p12|pfx|db|sqlite3?|dump|bak|map)$/i;
const FORBIDDEN_EXT_PRIVATE = /\.(?:pem|key|p12|pfx)$/i;

const SECRET_PATTERNS = [
  { name: 'private-key-block', re: new RegExp('-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE ' + 'KEY-----') },
  { name: 'github-token', re: new RegExp('\\b(?:gh[pousr]_' + '[A-Za-z0-9]{20,}|github_pat_' + '[A-Za-z0-9_]{30,})\\b') },
  { name: 'aws-access-key', re: new RegExp('\\bAKIA' + '[0-9A-Z]{16}\\b') },
  { name: 'openai-key', re: new RegExp('\\bsk-(?:proj|live)-' + '[A-Za-z0-9_-]{20,}\\b') },
];

const LOCAL_PATH_PUBLIC = new RegExp(
  '(?:^|[\\s"\'(`=])(?:file://' + '/|(?:\\/' + 'Users|\\/' + 'home|\\/' + 'tmp)\\/|[A-Za-z]:[\\\\/]+' + 'Users[\\\\/])',
  'im',
);
const LOCAL_PATH_PRIVATE = new RegExp(
  '(?:^|[\\s"\'(`=])(?:file://' + '/|(?:\\/' + 'Users|\\/' + 'home)\\/[A-Za-z0-9._-]+\\/|[A-Za-z]:[\\\\/]+' + 'Users[\\\\/][A-Za-z0-9._-]+[\\\\/])',
  'im',
);

const PRIVATE_V4 =
  /(?<![\w.])(?:10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168)(?:\.\d{1,3}){2}(?!\w|\.\d)/g;
const PRIVATE_V6 = /(?<![\w:])f[cd][\da-f]{2}:[\da-f:]+/gi;

function isSafeEnvExample(path) {
  const name = basename(path).toLowerCase();
  return name === '.env.example' || name === '.env.sample' || name === '.env.template';
}

function firstMatchLine(text, re) {
  const flags = re.flags.replace(/g/g, '');
  const m = new RegExp(re.source, flags).exec(text);
  if (!m) return null;
  let line = 1;
  for (let i = 0; i < m.index; i += 1) {
    if (text[i] === '\n') line += 1;
  }
  return line;
}

export function scanFileContent(path, text, options = {}) {
  const mode = options.mode ?? 'public';
  const extraDenied = options.extraDenied ?? [];
  const findings = [];

  const parts = path.split('/');
  const segRe = mode === 'public' ? EXCLUDED_SEGMENTS_PUBLIC : EXCLUDED_SEGMENTS_PRIVATE;
  const extRe = mode === 'public' ? FORBIDDEN_EXT_PUBLIC : FORBIDDEN_EXT_PRIVATE;

  if (parts.some((p) => !p || p === '..')) {
    findings.push({ rule: 'invalid-path', detail: 'empty or traversal path segment' });
  }
  if (!isSafeEnvExample(path)) {
    if (parts.some((p) => segRe.test(p))) {
      findings.push({ rule: 'excluded-path', detail: 'forbidden path segment' });
    }
    if (mode === 'private' && /^\.env(?:\..+)?$/i.test(basename(path))) {
      findings.push({ rule: 'excluded-env', detail: 'real .env file tracked in git' });
    }
  }
  if (extRe.test(path)) {
    findings.push({ rule: 'forbidden-artifact', detail: 'forbidden file extension' });
  }

  const isBinary = text.includes('\0');
  if (mode === 'public' && isBinary) {
    findings.push({ rule: 'binary-file', detail: 'unexpected binary data in public repo' });
  }

  if (!isBinary) {
    for (const { name, re } of SECRET_PATTERNS) {
      const line = firstMatchLine(text, re);
      if (line !== null) {
        findings.push({ rule: name, line, detail: `matched secret pattern ${name}` });
      }
    }

    const pathRe = mode === 'public' ? LOCAL_PATH_PUBLIC : LOCAL_PATH_PRIVATE;
    const pathLine = firstMatchLine(text, pathRe);
    if (pathLine !== null) {
      findings.push({ rule: 'local-filesystem-path', line: pathLine, detail: 'hardcoded local developer path' });
    }

    if (mode === 'public') {
      for (const m of text.matchAll(PRIVATE_V4)) {
        const ip = m[0];
        if (isIPv4(ip)) {
          let line = 1;
          for (let i = 0; i < m.index; i += 1) if (text[i] === '\n') line += 1;
          findings.push({ rule: 'private-ipv4', line, detail: `private IPv4 ${ip}` });
          break;
        }
      }
      for (const m of text.matchAll(PRIVATE_V6)) {
        const ip = m[0];
        if (isIPv6(ip)) {
          let line = 1;
          for (let i = 0; i < m.index; i += 1) if (text[i] === '\n') line += 1;
          findings.push({ rule: 'private-ipv6', line, detail: `private IPv6 ${ip}` });
          break;
        }
      }
    }

    for (const item of extraDenied) {
      const re = item.regex instanceof RegExp ? item.regex : new RegExp(item.pattern, item.flags ?? 'i');
      const line = firstMatchLine(text, re);
      if (line !== null) {
        findings.push({ rule: item.name ?? 'custom-denied', line, detail: `matched custom deny rule ${item.name ?? item.pattern}` });
      }
    }
  }

  return findings;
}

export function scanGitRepo(root, options = {}) {
  const mode = options.mode ?? 'public';
  const ignorePaths = new Set(options.ignorePaths ?? []);
  const output = execFileSync('git', ['-C', root, 'ls-files', '--stage', '-z'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });

  const results = [];
  for (const entry of output.split('\0').filter(Boolean)) {
    const tab = entry.indexOf('\t');
    const meta = entry.slice(0, tab);
    const relPath = entry.slice(tab + 1);
    if (ignorePaths.has(relPath)) continue;

    const absPath = resolve(root, relPath);
    if (!existsSync(absPath)) continue;

    const stat = lstatSync(absPath);
    if (!meta.startsWith('100') || !stat.isFile()) {
      if (mode === 'public' || stat.isSymbolicLink()) {
        results.push({ path: relPath, rule: 'non-regular-file', detail: 'symlink or submodule entry' });
      }
      continue;
    }

    // Skip very large binary blobs in private mode after extension checks
    const maxBytes = mode === 'public' ? 10 * 1024 * 1024 : 2 * 1024 * 1024;
    if (stat.size > maxBytes) {
      const extFindings = scanFileContent(relPath, '', options);
      for (const f of extFindings) results.push({ path: relPath, ...f });
      continue;
    }

    const content = readFileSync(absPath, 'utf8');
    const fileFindings = scanFileContent(relPath, content, options);
    for (const f of fileFindings) {
      results.push({ path: relPath, ...f });
    }
  }
  return results;
}

export function applyRatchet(findings, ratchetData) {
  const keyOf = (f) => `${f.path}::${f.rule}`;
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
  return { ok: added.length === 0 && stale.length === 0, added, stale, actualCounts };
}

function parseArgs(argv) {
  const opts = { mode: 'public', root: process.cwd(), json: false, writeRatchet: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--mode') opts.mode = argv[++i];
    else if (a === '--root') opts.root = resolve(argv[++i]);
    else if (a === '--config') opts.configPath = resolve(argv[++i]);
    else if (a === '--ratchet') opts.ratchetPath = resolve(argv[++i]);
    else if (a === '--write-ratchet') opts.writeRatchet = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') {
      console.log('Usage: jx-hygiene.mjs [--mode public|private] [--root DIR] [--config FILE] [--ratchet FILE] [--write-ratchet] [--json]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  if (!['public', 'private'].includes(opts.mode)) {
    throw new Error(`Invalid --mode: ${opts.mode}`);
  }
  return opts;
}

if (import.meta.main) {
  const opts = parseArgs(process.argv.slice(2));
  const cfg = opts.configPath ? JSON.parse(readFileSync(opts.configPath, 'utf8')) : {};
  const findings = scanGitRepo(opts.root, {
    mode: opts.mode,
    extraDenied: cfg.extraDenied ?? [],
    ignorePaths: cfg.ignorePaths ?? [],
  });

  if (opts.writeRatchet) {
    if (!opts.ratchetPath) throw new Error('--write-ratchet requires --ratchet <file>');
    const entries = {};
    for (const f of findings) {
      const k = `${f.path}::${f.rule}`;
      entries[k] = (entries[k] ?? 0) + 1;
    }
    const sorted = Object.fromEntries(Object.entries(entries).sort(([a], [b]) => a.localeCompare(b)));
    writeFileSync(opts.ratchetPath, `${JSON.stringify({ schema: 'jx.hygiene_ratchet.v1', mode: opts.mode, entries: sorted }, null, 2)}\n`);
    console.log(`Wrote ratchet (${Object.keys(sorted).length} entries) to ${opts.ratchetPath}`);
    process.exit(0);
  }

  if (opts.ratchetPath) {
    const ratchetData = JSON.parse(readFileSync(opts.ratchetPath, 'utf8'));
    const diff = applyRatchet(findings, ratchetData);
    if (opts.json) {
      console.log(JSON.stringify({ mode: opts.mode, total: findings.length, ok: diff.ok, added: diff.added, stale: diff.stale }, null, 2));
    } else if (diff.ok) {
      console.log(`[OK] jx-hygiene (${opts.mode}): matches ratchet (${findings.length} legacy entries, 0 new)`);
    } else {
      for (const a of diff.added) console.error(`[FAIL] NEW hygiene violation: ${a.key} (expected ${a.expected}, actual ${a.actual})`);
      for (const s of diff.stale) console.error(`[FAIL] STALE ratchet entry (shrink ratchet!): ${s.key} (expected ${s.expected}, actual ${s.actual})`);
    }
    process.exit(diff.ok ? 0 : 1);
  }

  if (opts.json) {
    console.log(JSON.stringify({ mode: opts.mode, total: findings.length, ok: findings.length === 0, findings }, null, 2));
  } else if (findings.length === 0) {
    console.log(`[OK] jx-hygiene (${opts.mode}): 0 violations`);
  } else {
    for (const f of findings) {
      const loc = f.line ? `${f.path}:${f.line}` : f.path;
      console.error(`[FAIL] ${loc}: [${f.rule}] ${f.detail}`);
    }
  }
  process.exit(findings.length === 0 ? 0 : 1);
}

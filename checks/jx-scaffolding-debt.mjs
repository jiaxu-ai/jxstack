#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const MARKER = '[SCAFFOLDING-DEBT]';
const CODE_EXT = /\.(?:go|ts|tsx|mts|cts|js|mjs|cjs|py|rs|cs|sql|sh|zsh|yaml|yml)$/i;

const COMMENT_MARKER_RE = /^\s*(?:#|\/\/|--|\/\*|\*)\s*\[SCAFFOLDING-DEBT\]/;

export function scanScaffoldingDebtText(path, text) {
  const lines = text.split(/\r?\n/);
  const items = [];
  const errors = [];

  for (let i = 0; i < lines.length; i += 1) {
    if (!COMMENT_MARKER_RE.test(lines[i])) continue;

    const windowLines = lines.slice(i, Math.min(lines.length, i + 8));
    let why = '';
    let retireWhen = '';
    for (const l of windowLines) {
      const mWhy = l.match(/\bWHY\s*:\s*(.+)$/);
      if (mWhy && !why) why = mWhy[1].trim();
      const mRetire = l.match(/\bRETIRE_WHEN\s*:\s*(.+)$/);
      if (mRetire && !retireWhen) retireWhen = mRetire[1].trim();
    }

    const entry = { path, line: i + 1, why, retireWhen };
    items.push(entry);
    if (!why || !retireWhen) {
      errors.push({
        path,
        line: i + 1,
        detail: `incomplete ${MARKER} block (requires both non-empty WHY: and RETIRE_WHEN: within 7 lines)`,
      });
    }
  }

  return { items, errors };
}

export function scanRepoScaffoldingDebt(root) {
  const output = execFileSync('git', ['-C', root, 'ls-files', '-z'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });

  const items = [];
  const errors = [];
  for (const relPath of output.split('\0').filter(Boolean)) {
    if (!CODE_EXT.test(relPath)) continue;
    const absPath = resolve(root, relPath);
    if (!existsSync(absPath)) continue;
    const stat = lstatSync(absPath);
    if (!stat.isFile() || stat.size > 2 * 1024 * 1024) continue;

    const text = readFileSync(absPath, 'utf8');
    if (!text.includes(MARKER)) continue;
    const res = scanScaffoldingDebtText(relPath, text);
    items.push(...res.items);
    errors.push(...res.errors);
  }
  return { items, errors };
}

function parseArgs(argv) {
  const opts = { root: process.cwd(), max: null, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--root') opts.root = resolve(argv[++i]);
    else if (a === '--max') opts.max = Number(argv[++i]);
    else if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') {
      console.log('Usage: jx-scaffolding-debt.mjs [--root DIR] [--max N] [--json]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  return opts;
}

if (import.meta.main) {
  const opts = parseArgs(process.argv.slice(2));
  const { items, errors } = scanRepoScaffoldingDebt(opts.root);
  if (opts.max !== null && items.length > opts.max) {
    errors.push({
      path: '.',
      line: 0,
      detail: `scaffolding debt count ${items.length} exceeds ceiling --max ${opts.max}`,
    });
  }

  if (opts.json) {
    console.log(JSON.stringify({ ok: errors.length === 0, count: items.length, items, errors }, null, 2));
  } else if (errors.length === 0) {
    console.log(`[OK] jx-scaffolding-debt: ${items.length} documented debt item(s), 0 malformed`);
    for (const it of items) {
      console.log(`  - ${it.path}:${it.line} | WHY: ${it.why} | RETIRE_WHEN: ${it.retireWhen}`);
    }
  } else {
    for (const e of errors) {
      console.error(`[FAIL] ${e.path}:${e.line}: ${e.detail}`);
    }
  }
  process.exit(errors.length === 0 ? 0 : 1);
}

#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_SOURCE = resolve(THIS_DIR, '..');

export const ALLOWED_CHECKS = new Set([
  'jx-hygiene.mjs',
  'jx-go-test-hygiene.mjs',
  'jx-scaffolding-debt.mjs',
  'jx-proof-receipt.mjs',
  'jx-proof-receipt.schema.json',
]);

export function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function readJxstackMeta(sourceRoot) {
  const pkg = JSON.parse(readFileSync(join(sourceRoot, 'package.json'), 'utf8'));
  let commit = 'unknown';
  try {
    commit = execFileSync('git', ['-C', sourceRoot, 'rev-parse', '--short=12', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    // non-git source directory
  }
  return { version: pkg.version, commit };
}

export function syncChecks({ sourceRoot = DEFAULT_SOURCE, destDir, checks }) {
  if (!destDir) throw new Error('destDir is required');
  if (!Array.isArray(checks) || checks.length === 0) {
    throw new Error('at least one check filename is required');
  }
  for (const name of checks) {
    if (!ALLOWED_CHECKS.has(name)) {
      throw new Error(`unsupported check file: ${name} (allowed: ${[...ALLOWED_CHECKS].join(', ')})`);
    }
  }

  const outDir = resolve(destDir);
  mkdirSync(outDir, { recursive: true });
  const files = {};
  for (const name of [...checks].sort()) {
    const src = join(sourceRoot, 'checks', name);
    if (!existsSync(src)) throw new Error(`missing source check: ${src}`);
    const dst = join(outDir, name);
    copyFileSync(src, dst);
    files[name] = { sha256: sha256File(dst) };
  }

  const meta = readJxstackMeta(sourceRoot);
  const manifest = {
    schema: 'jx.vendored_checks.v1',
    source: 'jiaxu-ai/jxstack',
    version: meta.version,
    commit: meta.commit,
    files,
  };
  const manifestPath = join(outDir, 'manifest.json');
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return { outDir, manifestPath, manifest };
}

export function verifyVendoredChecks(destDir) {
  const outDir = resolve(destDir);
  const manifestPath = join(outDir, 'manifest.json');
  const errors = [];
  if (!existsSync(manifestPath)) {
    return { ok: false, errors: [`missing manifest.json in ${outDir}`] };
  }
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  } catch (err) {
    return { ok: false, errors: [`invalid manifest.json: ${err.message}`] };
  }
  if (manifest.schema !== 'jx.vendored_checks.v1' || !manifest.files || typeof manifest.files !== 'object') {
    return { ok: false, errors: ['manifest.json does not match schema jx.vendored_checks.v1'] };
  }

  for (const [name, entry] of Object.entries(manifest.files)) {
    const filePath = join(outDir, name);
    if (!existsSync(filePath)) {
      errors.push(`missing vendored check: ${name}`);
      continue;
    }
    const actual = sha256File(filePath);
    if (actual !== entry.sha256) {
      errors.push(`sha256 mismatch for ${name}: expected ${entry.sha256}, actual ${actual}`);
    }
  }
  return { ok: errors.length === 0, errors, manifest };
}

function parseArgs(argv) {
  const opts = { sourceRoot: DEFAULT_SOURCE, mode: 'sync', destDir: null, checks: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--source') opts.sourceRoot = resolve(argv[++i]);
    else if (a === '--dest') opts.destDir = resolve(argv[++i]);
    else if (a === '--checks') opts.checks = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--verify') {
      opts.mode = 'verify';
      opts.destDir = resolve(argv[++i]);
    } else if (a === '--help' || a === '-h') {
      console.log(
        'Usage: jx-sync-checks.mjs --dest DIR --checks jx-hygiene.mjs,jx-scaffolding-debt.mjs | --verify DIR',
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  return opts;
}

if (import.meta.main) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.mode === 'verify') {
    const res = verifyVendoredChecks(opts.destDir);
    if (res.ok) {
      console.log(
        `[OK] vendored checks verified (${Object.keys(res.manifest.files).length} file(s), jxstack ${res.manifest.version}@${res.manifest.commit})`,
      );
      process.exit(0);
    }
    for (const e of res.errors) console.error(`[FAIL] ${e}`);
    process.exit(1);
  }

  const res = syncChecks(opts);
  console.log(
    `[OK] synced ${Object.keys(res.manifest.files).length} check(s) to ${res.outDir} (manifest: ${res.manifest.version}@${res.manifest.commit})`,
  );
}

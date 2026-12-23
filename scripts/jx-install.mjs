#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_SOURCE = resolve(THIS_DIR, '..');

const INSTALL_MARKER = '.jxstack-install.json';
const COPY_ENTRIES = [
  'plugin.json',
  'package.json',
  'README.md',
  'LICENSE',
  'NOTICE',
  '.antigravity-plugin',
  '.claude-plugin',
  '.codex-plugin',
  '.cursor-plugin',
  'skills',
  'agents',
  'checks',
  'scripts',
  'docs',
];

export const HARNESS_SPECS = {
  agents: {
    label: 'Universal (.agents)',
    detectPaths: [],
    alwaysIncludeInAuto: true,
    skillsDir: '.agents/skills',
    defaultMode: 'workflows',
  },
  pi: {
    label: 'Pi',
    detectPaths: ['.pi'],
    skillsDir: '.pi/agent/skills',
    defaultMode: 'workflows',
  },
  claude: {
    label: 'Claude Code',
    detectPaths: ['.claude'],
    skillsDir: '.claude/skills',
    defaultMode: 'workflows',
  },
  codex: {
    label: 'Codex',
    detectPaths: ['.codex'],
    skillsDir: '.codex/skills',
    defaultMode: 'workflows',
  },
  cursor: {
    label: 'Cursor',
    detectPaths: ['.cursor'],
    skillsDir: '.cursor/skills',
    pluginDir: '.cursor/plugins/local/jxstack',
    defaultMode: 'workflows',
  },
  antigravity: {
    label: 'Antigravity / Orca',
    detectPaths: ['.gemini/config', '.gemini/antigravity'],
    skillsDir: '.gemini/config/skills',
    defaultMode: 'slim',
  },
};

export function defaultStoreDir(homeDir = homedir()) {
  if (process.env.XDG_DATA_HOME && homeDir === homedir()) {
    return join(process.env.XDG_DATA_HOME, 'jxstack');
  }
  return join(homeDir, '.local', 'share', 'jxstack');
}

export function detectInstalledHarnesses(homeDir = homedir()) {
  const detected = [];
  for (const [name, spec] of Object.entries(HARNESS_SPECS)) {
    if (spec.alwaysIncludeInAuto || spec.detectPaths.some((rel) => existsSync(join(homeDir, rel)))) {
      detected.push(name);
    }
  }
  return detected;
}

export function resolveTargets(targetArg, homeDir = homedir()) {
  if (!targetArg || targetArg === 'auto') return detectInstalledHarnesses(homeDir);
  if (targetArg === 'all') return Object.keys(HARNESS_SPECS);
  const list = Array.isArray(targetArg)
    ? targetArg
    : String(targetArg)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
  for (const name of list) {
    if (!HARNESS_SPECS[name]) {
      throw new Error(`Unknown target harness: ${name} (allowed: auto, all, ${Object.keys(HARNESS_SPECS).join(', ')})`);
    }
  }
  return list;
}

export function discoverWorkflowSkills(sourceRoot) {
  const skillsRoot = join(sourceRoot, 'skills');
  if (!existsSync(skillsRoot)) {
    throw new Error(`skills/ directory not found under ${sourceRoot}`);
  }
  return readdirSync(skillsRoot)
    .filter((name) => name.startsWith('jx-') && statSync(join(skillsRoot, name)).isDirectory())
    .filter((name) => existsSync(join(skillsRoot, name, 'SKILL.md')))
    .sort();
}

export function isGitWorktree(sourceRoot) {
  const dotGit = join(sourceRoot, '.git');
  if (!existsSync(dotGit)) return false;
  try {
    if (!lstatSync(dotGit).isFile()) return false;
    return /gitdir:\s*.+\/worktrees\//.test(readFileSync(dotGit, 'utf8'));
  } catch {
    return false;
  }
}

function readSourceMeta(sourceRoot) {
  const pkgPath = join(sourceRoot, 'package.json');
  const version = existsSync(pkgPath) ? JSON.parse(readFileSync(pkgPath, 'utf8')).version : 'unknown';
  let commit = 'unknown';
  try {
    commit = execFileSync('git', ['-C', sourceRoot, 'rev-parse', '--short=12', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    // non-git source
  }
  return { version, commit };
}

function hasValidInstallMarker(dir) {
  const markerPath = join(dir, INSTALL_MARKER);
  try {
    const st = lstatSync(markerPath);
    if (!st.isFile()) return false;
    const data = JSON.parse(readFileSync(markerPath, 'utf8'));
    return data?.schema === 'jx.local_install.v1';
  } catch {
    return false;
  }
}

export function syncManagedStore(sourceRoot, storeDir, { dryRun = false } = {}) {
  const canonicalSource = resolve(sourceRoot);
  const targetStore = resolve(storeDir);
  if (canonicalSource === targetStore) {
    return { ok: true, action: 'unchanged', storeDir: targetStore };
  }

  let existed = false;
  try {
    const st = lstatSync(targetStore);
    existed = true;
    if (!st.isDirectory()) {
      return {
        ok: false,
        action: 'conflict',
        linkPath: targetStore,
        storeDir: targetStore,
        reason: 'existing --store path is not a directory',
      };
    }
    const entries = readdirSync(targetStore);
    if (entries.length > 0 && !hasValidInstallMarker(targetStore)) {
      return {
        ok: false,
        action: 'conflict',
        linkPath: targetStore,
        storeDir: targetStore,
        reason: 'refusing to overwrite unmanaged non-empty directory (missing valid .jxstack-install.json)',
      };
    }
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }

  if (dryRun) {
    return { ok: true, action: existed ? 'updated' : 'created', storeDir: targetStore };
  }

  mkdirSync(dirname(targetStore), { recursive: true });
  const staging = `${targetStore}.staging-${process.pid}-${Date.now()}`;
  const backup = `${targetStore}.backup-${process.pid}-${Date.now()}`;
  mkdirSync(staging, { recursive: true });

  try {
    for (const rel of COPY_ENTRIES) {
      const src = join(canonicalSource, rel);
      if (!existsSync(src)) continue;
      cpSync(src, join(staging, rel), { recursive: true });
    }
    const meta = readSourceMeta(canonicalSource);
    writeFileSync(
      join(staging, INSTALL_MARKER),
      `${JSON.stringify(
        {
          schema: 'jx.local_install.v1',
          mode: 'copy',
          version: meta.version,
          commit: meta.commit,
          installed_at: new Date().toISOString(),
        },
        null,
        2,
      )}\n`,
    );

    if (existed) renameSync(targetStore, backup);
    renameSync(staging, targetStore);
    if (existed) rmSync(backup, { recursive: true, force: true });
    return { ok: true, action: existed ? 'updated' : 'created', storeDir: targetStore };
  } catch (err) {
    rmSync(staging, { recursive: true, force: true });
    if (existsSync(backup) && !existsSync(targetStore)) {
      renameSync(backup, targetStore);
    }
    throw err;
  }
}

function isManagedSymlink(linkPath, expectedTarget) {
  let st;
  try {
    st = lstatSync(linkPath);
  } catch {
    return { exists: false, isSymlink: false, managed: false, target: null };
  }
  if (!st.isSymbolicLink()) {
    return { exists: true, isSymlink: false, managed: false, target: null };
  }
  const rawTarget = readlinkSync(linkPath);
  const resolvedTarget = resolve(dirname(linkPath), rawTarget);
  const looksLikeJxstack =
    resolvedTarget === expectedTarget ||
    /(?:^|[\\/])jxstack(?:[\\/]skills[\\/]jx-[a-z0-9-]+)?$/.test(resolvedTarget);
  return { exists: true, isSymlink: true, managed: looksLikeJxstack, target: resolvedTarget };
}

function ensureSymlink(linkPath, targetPath, { dryRun = false } = {}) {
  const info = isManagedSymlink(linkPath, targetPath);
  if (info.exists && !info.isSymlink) {
    return { action: 'conflict', linkPath, targetPath, reason: 'existing non-symlink file or directory' };
  }
  if (info.exists && info.isSymlink && !info.managed) {
    return { action: 'conflict', linkPath, targetPath, reason: `existing foreign symlink -> ${info.target}` };
  }
  if (info.exists && info.target === targetPath) {
    return { action: 'unchanged', linkPath, targetPath };
  }
  if (!dryRun) {
    mkdirSync(dirname(linkPath), { recursive: true });
    if (info.exists) unlinkSync(linkPath);
    symlinkSync(targetPath, linkPath, 'dir');
  }
  return { action: info.exists ? 'updated' : 'created', linkPath, targetPath };
}

function removeSymlink(linkPath, expectedTarget, { dryRun = false } = {}) {
  const info = isManagedSymlink(linkPath, expectedTarget);
  if (!info.exists) return { action: 'absent', linkPath };
  if (!info.isSymlink || !info.managed) {
    return { action: 'skipped', linkPath, reason: 'not a jxstack-managed symlink' };
  }
  if (!dryRun) unlinkSync(linkPath);
  return { action: 'removed', linkPath };
}

function selectSkillsForTarget(spec, allWorkflowSkills, profileOverride) {
  const mode = profileOverride ?? spec.defaultMode;
  if (mode === 'slim') return ['jx-mode'];
  return allWorkflowSkills;
}

export function resolveEffectiveRoot({
  sourceRoot = DEFAULT_SOURCE,
  homeDir = homedir(),
  installMode = 'copy',
  storeDir = null,
} = {}) {
  return installMode === 'copy' ? resolve(storeDir ?? defaultStoreDir(homeDir)) : resolve(sourceRoot);
}

export function planOperations({
  sourceRoot = DEFAULT_SOURCE,
  homeDir = homedir(),
  targets = 'auto',
  profile = null,
  installMode = 'copy',
  storeDir = null,
} = {}) {
  const canonicalSource = resolve(sourceRoot);
  const targetRoot = resolveEffectiveRoot({ sourceRoot: canonicalSource, homeDir, installMode, storeDir });
  const workflowSkills = discoverWorkflowSkills(canonicalSource);
  const resolvedTargets = resolveTargets(targets, homeDir);
  const ops = [{ harness: 'root', kind: 'root', linkPath: join(homeDir, '.jxstack'), targetPath: targetRoot }];

  for (const name of resolvedTargets) {
    const spec = HARNESS_SPECS[name];
    const chosen = selectSkillsForTarget(spec, workflowSkills, profile);
    for (const skill of chosen) {
      ops.push({
        harness: name,
        kind: 'skill',
        skill,
        linkPath: join(homeDir, spec.skillsDir, skill),
        targetPath: join(targetRoot, 'skills', skill),
      });
    }
    if (spec.pluginDir) {
      ops.push({
        harness: name,
        kind: 'plugin',
        linkPath: join(homeDir, spec.pluginDir),
        targetPath: targetRoot,
      });
    }
  }
  return { targetRoot, resolvedTargets, ops };
}

export function installLocal(options = {}) {
  const installMode = options.installMode ?? 'copy';
  const sourceRoot = resolve(options.sourceRoot ?? DEFAULT_SOURCE);
  const homeDir = options.homeDir ?? homedir();
  const storeDir = resolve(options.storeDir ?? defaultStoreDir(homeDir));

  let storeResult = null;
  if (installMode === 'copy') {
    storeResult = syncManagedStore(sourceRoot, storeDir, { dryRun: options.dryRun });
    if (!storeResult.ok) {
      return {
        ok: false,
        installMode,
        targetRoot: storeDir,
        resolvedTargets: resolveTargets(options.targets ?? 'auto', homeDir),
        storeResult,
        results: [],
        conflicts: [storeResult],
      };
    }
  }

  const { targetRoot, resolvedTargets, ops } = planOperations({
    ...options,
    sourceRoot,
    homeDir,
    installMode,
    storeDir,
  });
  const results = ops.map((op) => ({
    ...op,
    ...ensureSymlink(op.linkPath, op.targetPath, { dryRun: options.dryRun }),
  }));
  const conflicts = results.filter((r) => r.action === 'conflict');
  return { ok: conflicts.length === 0, installMode, targetRoot, resolvedTargets, storeResult, results, conflicts };
}

function findRemainingHarnessReferences(homeDir, storeDir, workflowSkills, removedPaths) {
  const remaining = new Set();
  for (const [name, spec] of Object.entries(HARNESS_SPECS)) {
    for (const skill of workflowSkills) {
      const linkPath = join(homeDir, spec.skillsDir, skill);
      if (removedPaths.has(linkPath)) continue;
      const info = isManagedSymlink(linkPath, join(storeDir, 'skills', skill));
      if (info.exists && info.managed) {
        remaining.add(name);
        break;
      }
    }
    if (spec.pluginDir && !remaining.has(name)) {
      const linkPath = join(homeDir, spec.pluginDir);
      if (!removedPaths.has(linkPath)) {
        const info = isManagedSymlink(linkPath, storeDir);
        if (info.exists && info.managed) remaining.add(name);
      }
    }
  }
  return [...remaining].sort();
}

export function uninstallLocal(options = {}) {
  const sourceRoot = resolve(options.sourceRoot ?? DEFAULT_SOURCE);
  const homeDir = options.homeDir ?? homedir();
  const storeDir = resolve(options.storeDir ?? defaultStoreDir(homeDir));
  const targets = resolveTargets(options.targets ?? 'all', homeDir);
  const skillRoot = existsSync(join(storeDir, 'skills')) ? storeDir : sourceRoot;
  const workflowSkills = discoverWorkflowSkills(skillRoot);

  const ops = [];
  for (const name of targets) {
    const spec = HARNESS_SPECS[name];
    for (const skill of workflowSkills) {
      ops.push({
        harness: name,
        kind: 'skill',
        skill,
        linkPath: join(homeDir, spec.skillsDir, skill),
        targetPath: join(storeDir, 'skills', skill),
      });
    }
    if (spec.pluginDir) {
      ops.push({
        harness: name,
        kind: 'plugin',
        linkPath: join(homeDir, spec.pluginDir),
        targetPath: storeDir,
      });
    }
  }
  const results = ops.map((op) => ({
    ...op,
    ...removeSymlink(op.linkPath, op.targetPath, { dryRun: options.dryRun }),
  }));

  const removedPaths = new Set(results.filter((r) => r.action === 'removed').map((r) => r.linkPath));
  const remainingHarnesses = findRemainingHarnessReferences(homeDir, storeDir, workflowSkills, removedPaths);

  let storeRemoved = false;
  if (remainingHarnesses.length === 0) {
    const rootOp = { harness: 'root', kind: 'root', linkPath: join(homeDir, '.jxstack'), targetPath: storeDir };
    results.unshift({ ...rootOp, ...removeSymlink(rootOp.linkPath, rootOp.targetPath, { dryRun: options.dryRun }) });
    if (hasValidInstallMarker(storeDir)) {
      if (!options.dryRun) rmSync(storeDir, { recursive: true, force: true });
      storeRemoved = true;
    }
  }
  return { ok: true, storeRemoved, remainingHarnesses, results };
}

export function inspectStatus(options = {}) {
  const homeDir = options.homeDir ?? homedir();
  const storeDir = resolve(options.storeDir ?? defaultStoreDir(homeDir));
  const rootLink = join(homeDir, '.jxstack');
  let detectedMode = options.installMode ?? null;
  if (!detectedMode) {
    const rootInfo = isManagedSymlink(rootLink, storeDir);
    if (rootInfo.exists && rootInfo.target === storeDir && existsSync(join(storeDir, INSTALL_MARKER))) {
      detectedMode = 'copy';
    } else if (rootInfo.exists && rootInfo.target && rootInfo.target !== storeDir) {
      detectedMode = 'link';
    } else {
      detectedMode = 'copy';
    }
  }

  const effectiveSource =
    detectedMode === 'copy' && existsSync(join(storeDir, 'skills'))
      ? storeDir
      : resolve(options.sourceRoot ?? DEFAULT_SOURCE);

  const { targetRoot, resolvedTargets, ops } = planOperations({
    ...options,
    sourceRoot: effectiveSource,
    homeDir,
    installMode: detectedMode,
    storeDir,
  });

  const rows = ops.map((op) => {
    const info = isManagedSymlink(op.linkPath, op.targetPath);
    let state = 'missing';
    if (info.exists && !info.isSymlink) state = 'conflict';
    else if (info.exists && info.target === op.targetPath && existsSync(op.targetPath)) state = 'linked';
    else if (info.exists && info.managed) state = 'outdated';
    else if (info.exists) state = 'conflict';
    return { ...op, state, currentTarget: info.target };
  });
  const ok = rows.every((r) => r.state === 'linked');
  return { ok, installMode: detectedMode, targetRoot, resolvedTargets, rows };
}

function parseArgs(argv) {
  const opts = {
    sourceRoot: DEFAULT_SOURCE,
    homeDir: homedir(),
    targets: 'auto',
    profile: null,
    installMode: null,
    storeDir: null,
    action: 'install',
    dryRun: false,
    json: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--source') opts.sourceRoot = resolve(argv[++i]);
    else if (a === '--home') opts.homeDir = resolve(argv[++i]);
    else if (a === '--store') opts.storeDir = resolve(argv[++i]);
    else if (a === '--target') opts.targets = argv[++i];
    else if (a === '--profile') opts.profile = argv[++i];
    else if (a === '--mode') opts.installMode = argv[++i];
    else if (a === '--status') opts.action = 'status';
    else if (a === '--uninstall') opts.action = 'uninstall';
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') {
      console.log(
        [
          'Usage: jx-install.mjs [--status|--uninstall] [--mode copy|link] [--target auto|all|agents,pi,claude,codex,cursor,antigravity] [--profile slim|workflows] [--store DIR] [--source DIR] [--home DIR] [--dry-run] [--json]',
          '  --mode copy (default): materialize a stable managed snapshot in ~/.local/share/jxstack (survives worktree/branch deletion).',
          '  --mode link: symlink harnesses directly to --source for live jxstack development.',
          '  --target auto (default): install into ~/.agents plus only the harnesses detected on this machine.',
        ].join('\n'),
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  if (opts.profile !== null && !['slim', 'workflows'].includes(opts.profile)) {
    throw new Error(`Invalid --profile: ${opts.profile} (expected slim or workflows)`);
  }
  if (opts.installMode !== null && !['copy', 'link'].includes(opts.installMode)) {
    throw new Error(`Invalid --mode: ${opts.installMode} (expected copy or link)`);
  }
  return opts;
}

if (import.meta.main) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.action === 'status') {
    const st = inspectStatus(opts);
    if (opts.json) {
      console.log(JSON.stringify(st, null, 2));
    } else {
      const counts = {};
      for (const r of st.rows) counts[r.state] = (counts[r.state] ?? 0) + 1;
      console.log(
        `[${st.ok ? 'OK' : 'WARN'}] jxstack status (mode=${st.installMode}, root=${st.targetRoot}): ${JSON.stringify(counts)}`,
      );
      for (const h of ['root', ...st.resolvedTargets]) {
        const subset = st.rows.filter((r) => r.harness === h);
        const linked = subset.filter((r) => r.state === 'linked').length;
        const bad = subset.filter((r) => r.state !== 'linked');
        console.log(`  ${h.padEnd(12)} ${linked}/${subset.length} linked`);
        for (const b of bad.slice(0, 3)) {
          console.log(`    - [${b.state}] ${b.linkPath}${b.currentTarget ? ` -> ${b.currentTarget}` : ''}`);
        }
      }
    }
    process.exit(st.ok ? 0 : 1);
  }

  if (opts.action === 'uninstall') {
    const res = uninstallLocal({ ...opts, targets: opts.targets === 'auto' ? 'all' : opts.targets });
    const removed = res.results.filter((r) => r.action === 'removed').length;
    const keptNote =
      res.remainingHarnesses.length > 0
        ? ` (preserved managed store & ~/.jxstack; still referenced by: ${res.remainingHarnesses.join(', ')})`
        : '';
    console.log(
      `[OK] jxstack uninstall${opts.dryRun ? ' (dry-run)' : ''}: removed ${removed} symlink(s)${res.storeRemoved ? ' + managed store' : ''}${keptNote}`,
    );
    process.exit(0);
  }

  const installMode = opts.installMode ?? 'copy';
  const res = installLocal({ ...opts, installMode });
  if (opts.json) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    const summary = {};
    for (const r of res.results) summary[r.action] = (summary[r.action] ?? 0) + 1;
    console.log(
      `[${res.ok ? 'OK' : 'FAIL'}] jxstack install${opts.dryRun ? ' (dry-run)' : ''} (mode=${res.installMode}, root=${res.targetRoot}, targets=${res.resolvedTargets.join(',')}): ${JSON.stringify(summary)}`,
    );
    for (const c of res.conflicts) {
      console.error(`  [CONFLICT] ${c.linkPath}: ${c.reason}`);
    }
    if (res.installMode === 'link' && isGitWorktree(opts.sourceRoot)) {
      console.log(
        '[NOTE] --mode link points at a git worktree. Use default `--mode copy` for a stable worktree-independent installation.',
      );
    }
  }
  process.exit(res.ok ? 0 : 1);
}

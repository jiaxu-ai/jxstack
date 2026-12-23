#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

export const VALID_BUDGETS = new Set(['large', 'medium', 'small']);
export const ROLE_KEYS = [
  'worker',
  'verifier',
  'arena_runners',
  'arena_judge_pool',
  'interrogate_reviewers',
  'swarm_workers',
];
const LIST_ROLES = new Set(['arena_runners', 'arena_judge_pool', 'interrogate_reviewers']);

export function defaultConfig(budget = 'large') {
  if (!VALID_BUDGETS.has(budget)) {
    throw new Error(`Invalid budget: ${budget} (expected large, medium, or small)`);
  }
  const effortByBudget = { large: 'xhigh', medium: 'high', small: 'medium' };
  return {
    schema: 'jx.models_config.v1',
    budget,
    default_effort: effortByBudget[budget],
    roles: {
      worker: 'inherit-parent',
      verifier: 'inherit-parent',
      arena_runners: ['inherit-parent', 'inherit-parent'],
      arena_judge_pool: ['inherit-parent'],
      interrogate_reviewers: ['inherit-parent'],
      swarm_workers: 'inherit-parent',
    },
  };
}

export function configPathForHome(homeDir = homedir()) {
  const xdg = process.env.XDG_CONFIG_HOME && homeDir === homedir()
    ? process.env.XDG_CONFIG_HOME
    : join(homeDir, '.config');
  return join(xdg, 'jxstack', 'models.json');
}

export function loadConfig(homeDir = homedir()) {
  const file = configPathForHome(homeDir);
  if (!existsSync(file)) return { exists: false, file, config: defaultConfig('large') };
  const parsed = JSON.parse(readFileSync(file, 'utf8'));
  return { exists: true, file, config: parsed };
}

export function applyOverrides(config, { budget = null, sets = [] } = {}) {
  const next = structuredClone(config);
  if (budget) {
    if (!VALID_BUDGETS.has(budget)) {
      throw new Error(`Invalid budget: ${budget}`);
    }
    next.budget = budget;
    next.default_effort = { large: 'xhigh', medium: 'high', small: 'medium' }[budget];
  }
  if (!next.roles || typeof next.roles !== 'object') next.roles = defaultConfig(next.budget).roles;

  for (const raw of sets) {
    const eq = raw.indexOf('=');
    if (eq <= 0) throw new Error(`Invalid --set expression (expected role=value): ${raw}`);
    const role = raw.slice(0, eq).trim();
    const val = raw.slice(eq + 1).trim();
    if (!ROLE_KEYS.includes(role)) {
      throw new Error(`Unknown role "${role}" (allowed: ${ROLE_KEYS.join(', ')})`);
    }
    if (LIST_ROLES.has(role)) {
      next.roles[role] = val.split(',').map((s) => s.trim()).filter(Boolean);
    } else {
      next.roles[role] = val;
    }
  }
  return next;
}

export function renderRuleBody(config) {
  const lines = [
    '# jxstack per-role model configuration (managed by scripts/jx-config.mjs)',
    `# budget: ${config.budget} (${config.default_effort})`,
  ];
  for (const role of ROLE_KEYS) {
    const val = config.roles[role];
    lines.push(`${role}: ${Array.isArray(val) ? val.join(', ') : val}`);
  }
  return `${lines.join('\n')}\n`;
}

export function saveConfig(config, { homeDir = homedir(), syncRules = false } = {}) {
  const file = configPathForHome(homeDir);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`);

  const mirrored = [];
  if (syncRules) {
    const body = renderRuleBody(config);
    const cursorBase = join(homeDir, '.cursor');
    if (existsSync(cursorBase)) {
      const target = join(cursorBase, 'rules', 'jxstack-models.mdc');
      mkdirSync(dirname(target), { recursive: true });
      const mdc = [
        '---',
        'description: jxstack per-role model choices (overrides skill defaults)',
        'alwaysApply: true',
        '---',
        body.trimEnd(),
        '',
      ].join('\n');
      writeFileSync(target, mdc);
      mirrored.push(target);
    }
    const claudeBase = join(homeDir, '.claude');
    if (existsSync(claudeBase)) {
      const target = join(claudeBase, 'rules', 'jxstack-models.md');
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, body);
      mirrored.push(target);
    }
  }

  return { file, mirrored };
}

function parseArgs(argv) {
  const opts = {
    mode: 'show',
    budget: null,
    sets: [],
    syncRules: false,
    homeDir: homedir(),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--show') opts.mode = 'show';
    else if (a === '--init' || a === '--write') opts.mode = 'write';
    else if (a === '--budget') opts.budget = argv[++i];
    else if (a === '--set') opts.sets.push(argv[++i]);
    else if (a === '--sync-rules') opts.syncRules = true;
    else if (a === '--home') opts.homeDir = resolve(argv[++i]);
    else if (a === '--help' || a === '-h') {
      console.log(
        'Usage: jx-config.mjs --show | --init [--budget large|medium|small] [--set role=val] [--sync-rules] [--home DIR]',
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
  const current = loadConfig(opts.homeDir);
  if (opts.mode === 'show' && !opts.budget && opts.sets.length === 0 && !opts.syncRules) {
    console.log(JSON.stringify({ exists: current.exists, file: current.file, config: current.config }, null, 2));
    process.exit(0);
  }
  const updated = applyOverrides(current.config, { budget: opts.budget, sets: opts.sets });
  const saved = saveConfig(updated, { homeDir: opts.homeDir, syncRules: opts.syncRules });
  console.log(`[OK] wrote ${saved.file} (budget=${updated.budget})`);
  for (const m of saved.mirrored) console.log(`  mirrored -> ${m}`);
}

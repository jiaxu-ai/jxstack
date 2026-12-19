#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const MANIFESTS = [
  'plugin.json',
  '.antigravity-plugin/plugin.json',
  '.cursor-plugin/plugin.json',
  '.claude-plugin/plugin.json',
  '.codex-plugin/plugin.json',
];

function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const map = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.+)$/);
    if (kv) map[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
  }
  return map;
}

function walkMarkdownFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === '.git' || name === 'node_modules') continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walkMarkdownFiles(full, out);
    else if (name.endsWith('.md')) out.push(full);
  }
  return out;
}

export function verifyPluginRepo(root) {
  const errors = [];

  // 1. Validate manifests and version consistency
  let expectedName = null;
  let expectedVersion = null;
  for (const rel of MANIFESTS) {
    const full = resolve(root, rel);
    if (!existsSync(full)) {
      errors.push(`missing manifest: ${rel}`);
      continue;
    }
    try {
      const data = JSON.parse(readFileSync(full, 'utf8'));
      if (!data.name || !data.version || !data.description) {
        errors.push(`${rel}: missing name, version, or description`);
      }
      if (expectedName === null) expectedName = data.name;
      else if (data.name !== expectedName) errors.push(`${rel}: name mismatch (${data.name} != ${expectedName})`);
      if (expectedVersion === null) expectedVersion = data.version;
      else if (data.version !== expectedVersion) errors.push(`${rel}: version mismatch (${data.version} != ${expectedVersion})`);
    } catch (err) {
      errors.push(`${rel}: invalid JSON (${err.message})`);
    }
  }

  // 2. Zero external runtime dependencies in package.json
  const pkgPath = resolve(root, 'package.json');
  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
    if (pkg.dependencies && Object.keys(pkg.dependencies).length > 0) {
      errors.push('package.json must not declare external runtime dependencies');
    }
  }

  // 3. Validate all skills/*/SKILL.md frontmatter
  const skillsDir = resolve(root, 'skills');
  if (!existsSync(skillsDir)) {
    errors.push('missing skills/ directory');
    return errors;
  }
  const skillDirs = readdirSync(skillsDir).filter((d) => statSync(join(skillsDir, d)).isDirectory());
  for (const dir of skillDirs) {
    const skillMd = join(skillsDir, dir, 'SKILL.md');
    if (!existsSync(skillMd)) {
      errors.push(`skills/${dir}: missing SKILL.md`);
      continue;
    }
    const fm = parseFrontmatter(readFileSync(skillMd, 'utf8'));
    if (!fm) {
      errors.push(`skills/${dir}/SKILL.md: missing YAML frontmatter`);
      continue;
    }
    if (fm.name !== dir) {
      errors.push(`skills/${dir}/SKILL.md: frontmatter name "${fm.name}" != directory "${dir}"`);
    }
    if (!fm.description || fm.description.length < 10) {
      errors.push(`skills/${dir}/SKILL.md: missing or too-short description`);
    }
  }

  // 4. Verify jx-mode playbook & principle indices match files 1:1
  const modePath = join(skillsDir, 'jx-mode', 'SKILL.md');
  if (existsSync(modePath)) {
    const modeText = readFileSync(modePath, 'utf8');
    const playbooksDir = join(skillsDir, 'jx-mode', 'playbooks');
    const actualPlaybooks = new Set(
      readdirSync(playbooksDir).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, '')),
    );
    const listedPlaybooks = new Set(
      [...modeText.matchAll(/^\d+\.\s+`([a-z0-9-]+)`/gm)].map((m) => m[1]),
    );
    for (const p of listedPlaybooks) {
      if (!actualPlaybooks.has(p)) errors.push(`jx-mode lists missing playbook: ${p}`);
    }
    for (const p of actualPlaybooks) {
      if (!listedPlaybooks.has(p)) errors.push(`orphan playbook not indexed in jx-mode: ${p}`);
    }

    const actualPrinciples = new Set(skillDirs.filter((d) => d.startsWith('principle-')));
    const listedPrinciples = new Set([...modeText.matchAll(/^-\s+`(principle-[a-z0-9-]+)`/gm)].map((m) => m[1]));
    for (const p of listedPrinciples) {
      if (!actualPrinciples.has(p)) errors.push(`jx-mode lists missing principle skill: ${p}`);
    }
    for (const p of actualPrinciples) {
      if (!listedPrinciples.has(p)) errors.push(`orphan principle skill not indexed in jx-mode: ${p}`);
    }
  }

  // 5. Validate agents/*.md frontmatter
  const agentsDir = resolve(root, 'agents');
  if (existsSync(agentsDir)) {
    for (const file of readdirSync(agentsDir).filter((f) => f.endsWith('.md'))) {
      const fm = parseFrontmatter(readFileSync(join(agentsDir, file), 'utf8'));
      const expected = file.replace(/\.md$/, '');
      if (!fm || fm.name !== expected || !fm.description) {
        errors.push(`agents/${file}: invalid frontmatter (expected name="${expected}")`);
      }
    }
  }

  // 6. Validate local relative markdown links
  for (const mdPath of walkMarkdownFiles(root)) {
    const text = readFileSync(mdPath, 'utf8').replace(/```[\s\S]*?```/g, '');
    for (const m of text.matchAll(/\[[^\]]+\]\(([^)#\s]+)(?:#[^)]+)?\)/g)) {
      const target = m[1];
      if (/^(?:https?:|mailto:|file:|<)/i.test(target) || target.includes('<')) continue;
      const resolved = resolve(dirname(mdPath), target);
      if (!existsSync(resolved)) {
        errors.push(`${mdPath}: broken relative link -> ${target}`);
      }
    }
  }

  return errors;
}

if (import.meta.main) {
  const root = process.argv[2] ? resolve(process.argv[2]) : process.cwd();
  const errors = verifyPluginRepo(root);
  if (errors.length === 0) {
    console.log('[OK] jx-plugin-check: manifests, skills, playbooks, principles, agents & links valid');
    process.exit(0);
  }
  for (const e of errors) console.error(`[FAIL] ${e}`);
  process.exit(1);
}

#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const ALLOWED_LEAN_AXIOMS = new Set(['propext', 'Classical.choice', 'Quot.sound']);
export const DEFAULT_TLA_STATE_BUDGET = 500;
export const DEFAULT_LEMMA_NODE_BUDGET = 60;
export const DEFAULT_PROOF_BLOCK_BUDGET = 40;

export class SoundnessError extends Error {
  constructor(message) {
    super(message);
    this.name = 'SoundnessError';
    this.exitCode = 2;
  }
}

function escapeMermaid(text) {
  return String(text ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/"/g, '#34;')
    .replace(/</g, '#60;')
    .replace(/>/g, '#62;')
    .replace(/\[\[/g, '[#91;')
    .trim();
}

function unescapeDotLabel(raw) {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    if (raw[i] === '\\' && i + 1 < raw.length) {
      const next = raw[i + 1];
      out += next === 'n' ? '\n' : next;
      i += 1;
    } else {
      out += raw[i];
    }
  }
  return out;
}

export function parseTlaValue(raw) {
  const s = raw.trim();
  if (s === 'TRUE') return true;
  if (s === 'FALSE') return false;
  if (/^-?\d+$/.test(s)) return Number(s);
  if (s.startsWith('"') && s.endsWith('"')) {
    try {
      return JSON.parse(s);
    } catch {
      return s.slice(1, -1);
    }
  }
  if (s.startsWith('{') && s.endsWith('}')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    return splitTopLevel(inner, ',').map(parseTlaValue);
  }
  if (s.startsWith('<<') && s.endsWith('>>')) {
    const inner = s.slice(2, -2).trim();
    const seq = {};
    if (!inner) return seq;
    splitTopLevel(inner, ',').forEach((item, idx) => {
      seq[idx + 1] = parseTlaValue(item);
    });
    return seq;
  }
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return {};
    const obj = {};
    for (const part of splitTopLevel(inner, ',')) {
      const idx = part.indexOf('|->');
      if (idx === -1) return s;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 3).trim();
      obj[k] = parseTlaValue(v);
    }
    return obj;
  }
  return s;
}

function splitTopLevel(text, sep) {
  const parts = [];
  let depthParen = 0;
  let depthBrace = 0;
  let depthBracket = 0;
  let depthAngle = 0;
  let inStr = false;
  let start = 0;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (inStr) {
      if (ch === '\\') i += 1;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      continue;
    }
    if (ch === '(') depthParen += 1;
    else if (ch === ')') depthParen -= 1;
    else if (ch === '{') depthBrace += 1;
    else if (ch === '}') depthBrace -= 1;
    else if (ch === '[') depthBracket += 1;
    else if (ch === ']') depthBracket -= 1;
    else if (ch === '<' && next === '<') {
      depthAngle += 1;
      i += 1;
    } else if (ch === '>' && next === '>') {
      depthAngle -= 1;
      i += 1;
    } else if (
      ch === sep &&
      depthParen === 0 &&
      depthBrace === 0 &&
      depthBracket === 0 &&
      depthAngle === 0
    ) {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = text.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

export function parseTlaStateBlock(text) {
  const vars = {};
  const lines = text.split(/\r?\n/);
  let currentName = null;
  let currentBuf = [];

  const flush = () => {
    if (currentName !== null) {
      vars[currentName] = parseTlaValue(currentBuf.join('\n'));
      currentName = null;
      currentBuf = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = /^(?:\/\\\s*)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (m) {
      flush();
      currentName = m[1];
      currentBuf = [m[2]];
    } else if (currentName !== null) {
      currentBuf.push(line);
    }
  }
  flush();
  return vars;
}

function stableVarsKey(vars) {
  const keys = Object.keys(vars).sort();
  return JSON.stringify(Object.fromEntries(keys.map((k) => [k, vars[k]])));
}

export function parseTlcDot(dotText) {
  const states = new Map();
  const steps = [];
  const stepSeen = new Set();

  for (const line of dotText.split(/\r?\n/)) {
    const edge = /^\s*(-?\d+)\s*->\s*(-?\d+)\s*(?:\[(.*)\])?\s*;?\s*$/.exec(line);
    if (edge) {
      const from = edge[1];
      const to = edge[2];
      const attrs = edge[3] ?? '';
      const labelMatch = /\blabel\s*=\s*"((?:[^"\\]|\\.)*)"/.exec(attrs);
      const action = labelMatch ? unescapeDotLabel(labelMatch[1]).trim() : '';
      const key = `${from}->${to}::${action}`;
      if (!stepSeen.has(key)) {
        stepSeen.add(key);
        steps.push({ from, to, action });
      }
      continue;
    }
    const node = /^\s*(-?\d+)\s*\[(.*)\]\s*;?\s*$/.exec(line);
    if (node) {
      const id = node[1];
      const attrs = node[2] ?? '';
      const labelMatch = /\blabel\s*=\s*"((?:[^"\\]|\\.)*)"/.exec(attrs);
      if (!labelMatch) continue;
      const rawLabel = unescapeDotLabel(labelMatch[1]);
      const start = /style\s*=\s*filled/.test(attrs);
      const breaks = [];
      const breakAttr = /breaks\s*=\s*"([^"]+)"/.exec(attrs);
      if (breakAttr) {
        for (const r of breakAttr[1].split(',').map((s) => s.trim()).filter(Boolean)) breaks.push(r);
      }
      states.set(id, { id, vars: parseTlaStateBlock(rawLabel), start, breaks });
    }
  }

  for (const st of steps) {
    if (!states.has(st.from) || !states.has(st.to)) {
      throw new SoundnessError(`TLC DOT step "${st.action}" references missing node ${st.from} -> ${st.to}`);
    }
  }
  return { states, steps };
}

export function parseTlcOutput(tlcText) {
  const violations = [];
  const checkerErrors = [];
  const lines = tlcText.split(/\r?\n/);

  let distinctStates = null;
  const distinctRe = /(\d+)\s+distinct states found/i;
  const completedClean = /Model checking completed\.\s*No error has been found\./i.test(tlcText);

  let currentRule = null;
  let currentTrace = [];
  let inState = null;
  let stateBuf = [];
  let loopIndex = null;

  const flushState = () => {
    if (inState !== null) {
      currentTrace.push({
        index: inState.index,
        action: inState.action,
        vars: parseTlaStateBlock(stateBuf.join('\n')),
      });
      inState = null;
      stateBuf = [];
    }
  };

  const flushViolation = () => {
    flushState();
    if (currentRule) {
      violations.push({
        rule: currentRule.name,
        kind: currentRule.kind,
        trace: currentTrace,
        loopIndex,
      });
      currentRule = null;
      currentTrace = [];
      loopIndex = null;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const dm = distinctRe.exec(line);
    if (dm) distinctStates = Number(dm[1]);

    const inv = /^Error:\s*Invariant\s+([A-Za-z0-9_]+)\s+is violated/i.exec(trimmed);
    if (inv) {
      flushViolation();
      currentRule = { name: inv[1], kind: 'invariant' };
      continue;
    }
    if (/^Error:\s*Deadlock reached/i.test(trimmed)) {
      flushViolation();
      currentRule = { name: 'NoDeadlock', kind: 'deadlock' };
      continue;
    }
    if (/^Error:\s*Temporal properties were violated/i.test(trimmed)) {
      flushViolation();
      currentRule = { name: 'TemporalProperty', kind: 'property' };
      continue;
    }
    const prop = /^Error:\s*(?:Action\s+)?Property\s+([A-Za-z0-9_]+)\s+is violated/i.exec(trimmed);
    if (prop) {
      flushViolation();
      currentRule = { name: prop[1], kind: 'property' };
      continue;
    }

    // Standard TLC counterexample trace headers (TLCTrace.java) belong to the active violation,
    // not to checker/parser failures — keep currentRule alive so following State lines attach.
    if (
      currentRule &&
      (/^Error:\s*The behavior up to this point is:/i.test(trimmed) ||
        /^Error:\s*The following behavior constitutes a counter-example:/i.test(trimmed))
    ) {
      continue;
    }

    if (
      /^Error:\s*/i.test(trimmed) ||
      /Parsing or semantic analysis failed/i.test(trimmed) ||
      /^Semantic errors?:/i.test(trimmed) ||
      /TLC threw an unexpected exception/i.test(trimmed) ||
      /^Fatal error\b/i.test(trimmed) ||
      /^Exception in thread\b/i.test(trimmed)
    ) {
      flushViolation();
      checkerErrors.push(trimmed);
      continue;
    }

    if (currentRule) {
      const stHeader = /^State\s+(\d+):\s*<([^>]+)>/.exec(trimmed);
      if (stHeader) {
        flushState();
        const rawAction = stHeader[2].trim();
        const actionName = /^Initial predicate/i.test(rawAction)
          ? ''
          : rawAction.split(/\s+/)[0].replace(/[^A-Za-z0-9_.-]/g, '');
        inState = { index: Number(stHeader[1]), action: actionName };
        continue;
      }
      if (/^State\s+\d+:\s*Stuttering\b/i.test(trimmed)) {
        flushState();
        if (currentTrace.length > 0) loopIndex = currentTrace.length - 1;
        continue;
      }
      const back = /^Back to state\s+(\d+)(?::\s*<([^>]+)>)?/i.exec(trimmed);
      if (back) {
        flushState();
        loopIndex = Number(back[1]) - 1;
        continue;
      }
      if (/^Finished\b|^Progress\b|^\d+\s+(?:states generated|distinct states)/i.test(trimmed)) {
        flushViolation();
        continue;
      }
      if (inState !== null) {
        stateBuf.push(line);
      }
    }
  }
  flushViolation();

  return { distinctStates, violations, checkerErrors, completedClean };
}

function buildGraphFromTraces(violations) {
  const states = new Map();
  const byKey = new Map();
  const steps = [];
  const stepSeen = new Set();
  let nextId = 1;

  const intern = (vars, isStart) => {
    const key = stableVarsKey(vars);
    let id = byKey.get(key);
    if (!id) {
      id = String(nextId++);
      byKey.set(key, id);
      states.set(id, { id, vars, start: isStart, breaks: [] });
    } else if (isStart) {
      states.get(id).start = true;
    }
    return id;
  };

  for (const v of violations) {
    let prevId = null;
    for (let i = 0; i < v.trace.length; i += 1) {
      const entry = v.trace[i];
      const id = intern(entry.vars, i === 0);
      if (prevId !== null) {
        const action = entry.action || 'Next';
        const sk = `${prevId}->${id}::${action}`;
        if (!stepSeen.has(sk)) {
          stepSeen.add(sk);
          steps.push({ from: prevId, to: id, action });
        }
      }
      if (i === v.trace.length - 1) {
        const st = states.get(id);
        if (!st.breaks.includes(v.rule)) st.breaks.push(v.rule);
      }
      prevId = id;
    }
    if (v.loopIndex !== null && v.trace[v.loopIndex] && prevId !== null) {
      const loopId = intern(v.trace[v.loopIndex].vars, false);
      const sk = `${prevId}->${loopId}::loop`;
      if (!stepSeen.has(sk)) {
        stepSeen.add(sk);
        steps.push({ from: prevId, to: loopId, action: 'loop' });
      }
    }
  }
  return { states, steps };
}

function attachViolationsToGraph(graph, violations) {
  const byKey = new Map();
  for (const st of graph.states.values()) {
    byKey.set(stableVarsKey(st.vars), st);
  }
  let syntheticId = 1;
  while (graph.states.has(`v${syntheticId}`)) syntheticId += 1;

  for (const v of violations) {
    if (!v.trace.length) continue;
    let prevId = null;
    for (let i = 0; i < v.trace.length; i += 1) {
      const entry = v.trace[i];
      const k = stableVarsKey(entry.vars);
      let st = byKey.get(k);
      if (!st) {
        const id = `v${syntheticId++}`;
        st = { id, vars: entry.vars, start: i === 0, breaks: [] };
        graph.states.set(id, st);
        byKey.set(k, st);
      }
      if (prevId !== null) {
        const traceAction = (entry.action ?? '').trim();
        const resolvedAction = traceAction || 'Next';
        const sameEndpoints = graph.steps.filter((s) => s.from === prevId && s.to === st.id);
        if (sameEndpoints.length === 0) {
          graph.steps.push({ from: prevId, to: st.id, action: resolvedAction });
        } else {
          const emptyIdx = graph.steps.findIndex((s) => s.from === prevId && s.to === st.id && !s.action);
          if (emptyIdx !== -1) {
            const alreadyLabeled = graph.steps.some(
              (s) => s.from === prevId && s.to === st.id && s.action === resolvedAction,
            );
            if (alreadyLabeled) {
              graph.steps.splice(emptyIdx, 1);
            } else {
              graph.steps[emptyIdx].action = resolvedAction;
            }
          } else if (
            traceAction &&
            !sameEndpoints.some((s) => s.action === traceAction)
          ) {
            graph.steps.push({ from: prevId, to: st.id, action: traceAction });
          }
        }
      }
      if (i === v.trace.length - 1 && !st.breaks.includes(v.rule)) {
        st.breaks.push(v.rule);
      }
      prevId = st.id;
    }
  }
}

function shortestBugPaths(graph) {
  const adj = new Map();
  for (const st of graph.steps) {
    if (!adj.has(st.from)) adj.set(st.from, []);
    adj.get(st.from).push(st);
  }

  const starts = [...graph.states.values()].filter((s) => s.start).map((s) => s.id);
  if (starts.length === 0 && graph.states.size > 0) {
    starts.push(graph.states.keys().next().value);
  }

  const dist = new Map();
  const prev = new Map();
  const queue = [];
  for (const id of starts) {
    dist.set(id, 0);
    queue.push(id);
  }

  while (queue.length > 0) {
    const cur = queue.shift();
    for (const edge of adj.get(cur) ?? []) {
      if (!dist.has(edge.to)) {
        dist.set(edge.to, dist.get(cur) + 1);
        prev.set(edge.to, edge);
        queue.push(edge.to);
      }
    }
  }

  const bestByRule = new Map();
  for (const st of graph.states.values()) {
    if (!st.breaks.length || !dist.has(st.id)) continue;
    for (const rule of st.breaks) {
      const curDist = dist.get(st.id);
      const existing = bestByRule.get(rule);
      if (!existing || curDist < existing.length) {
        const edges = [];
        const nodes = [st.id];
        let cursor = st.id;
        while (prev.has(cursor)) {
          const e = prev.get(cursor);
          edges.unshift(e);
          nodes.unshift(e.from);
          cursor = e.from;
        }
        bestByRule.set(rule, { rule, targetId: st.id, nodes, edges, length: curDist });
      }
    }
  }

  return [...bestByRule.values()].sort((a, b) => a.length - b.length || a.rule.localeCompare(b.rule));
}

function defaultStateLabel(vars) {
  const entries = Object.entries(vars).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return 'State';
  return entries.map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`).join(', ');
}

function formatStateLabel(view, vars) {
  if (!view?.state) return defaultStateLabel(vars);
  const raw = view.state(vars);
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw)) return raw.join(' / ');
  if (raw && typeof raw === 'object') {
    return Object.entries(raw)
      .map(([k, v]) => `${k}: ${v}`)
      .join(' | ');
  }
  throw new SoundnessError(`view.state(vars) must return string, string[], or object; got ${typeof raw}`);
}

export function compileTla({
  dotText = '',
  tlcText = '',
  tlcExitCode = null,
  view = null,
  stateBudget = DEFAULT_TLA_STATE_BUDGET,
} = {}) {
  const hasTlcText = Boolean(tlcText && tlcText.trim().length > 0);
  const parsedOut = hasTlcText
    ? parseTlcOutput(tlcText)
    : { distinctStates: null, violations: [], checkerErrors: [], completedClean: false };
  const graph = dotText ? parseTlcDot(dotText) : buildGraphFromTraces(parsedOut.violations);
  if (dotText && parsedOut.violations.length > 0) {
    attachViolationsToGraph(graph, parsedOut.violations);
  }

  const checkerErrors = [...parsedOut.checkerErrors];
  if (tlcExitCode !== null && tlcExitCode !== 0 && parsedOut.violations.length === 0) {
    checkerErrors.push(`TLC process exited with non-zero status ${tlcExitCode}`);
  }

  const totalStates = parsedOut.distinctStates ?? graph.states.size;
  const bugPaths = shortestBugPaths(graph);
  const brokenRules = [...new Set([...parsedOut.violations.map((v) => v.rule), ...bugPaths.map((b) => b.rule)])].sort();
  const bugPathOnly = totalStates > stateBudget;

  // Determine which model states & edges participate in the projected chart
  let activeStateIds = new Set(graph.states.keys());
  let activeSteps = graph.steps;
  if (bugPathOnly) {
    activeStateIds = new Set();
    const bugEdgeKeys = new Set();
    for (const bp of bugPaths) {
      for (const n of bp.nodes) activeStateIds.add(n);
      for (const e of bp.edges) bugEdgeKeys.add(`${e.from}->${e.to}::${e.action}`);
    }
    activeSteps = graph.steps.filter((e) => bugEdgeKeys.has(`${e.from}->${e.to}::${e.action}`));
  }

  // Track required bug-path edges so a view cannot hide them
  const requiredBugEdgeKeys = new Set();
  for (const bp of bugPaths) {
    for (const e of bp.edges) requiredBugEdgeKeys.add(`${e.from}->${e.to}::${e.action}`);
  }

  // Project states through view
  const labelByStateId = new Map();
  const chartStates = new Map();
  for (const id of activeStateIds) {
    const st = graph.states.get(id);
    if (!st) continue;
    const label = formatStateLabel(view, st.vars);
    labelByStateId.set(id, label);
    let bucket = chartStates.get(label);
    if (!bucket) {
      bucket = {
        label,
        modelIds: [],
        start: false,
        brokenCount: 0,
        rules: new Set(),
        groups: new Set(),
      };
      chartStates.set(label, bucket);
    }
    bucket.modelIds.push(id);
    if (st.start) bucket.start = true;
    if (st.breaks.length > 0) {
      bucket.brokenCount += 1;
      for (const r of st.breaks) bucket.rules.add(r);
    }
    if (view?.group) {
      const g = view.group(st.vars);
      if (g) bucket.groups.add(String(g));
    }
  }

  // Soundness rule: view must not merge states that break DIFFERENT non-empty rule sets
  for (const bucket of chartStates.values()) {
    const nonEmptyRuleSets = new Set();
    for (const id of bucket.modelIds) {
      const st = graph.states.get(id);
      if (st.breaks.length > 0) nonEmptyRuleSets.add([...st.breaks].sort().join(','));
    }
    if (nonEmptyRuleSets.size > 1) {
      throw new SoundnessError(
        `view.state() merged states breaking different rules into "${bucket.label}": ${[...nonEmptyRuleSets].join(' vs ')}`,
      );
    }
  }

  // Project edges and enforce view hiding soundness
  const chartEdges = new Map();
  const hiddenSteps = new Set();
  const modelOutCapable = new Set();
  const chartOutPresent = new Set();

  for (const e of activeSteps) {
    if (!activeStateIds.has(e.from) || !activeStateIds.has(e.to)) continue;
    const fromLabel = labelByStateId.get(e.from);
    const toLabel = labelByStateId.get(e.to);
    if (fromLabel === toLabel) continue;
    modelOutCapable.add(fromLabel);

    const fromVars = graph.states.get(e.from).vars;
    const toVars = graph.states.get(e.to).vars;
    const stepLabel = view?.step ? view.step(e.action, fromVars, toVars) : e.action || 'step';

    const edgeKey = `${e.from}->${e.to}::${e.action}`;
    if (stepLabel === null) {
      if (requiredBugEdgeKeys.has(edgeKey)) {
        throw new SoundnessError(
          `view.step() attempted to hide required bug-path step "${e.action}" (${fromLabel} -> ${toLabel})`,
        );
      }
      hiddenSteps.add(`${e.action} (${fromLabel} -> ${toLabel})`);
      continue;
    }

    const labelStr = String(stepLabel || e.action || 'step');
    const ck = `${fromLabel}-->${toLabel}::${labelStr}`;
    if (!chartEdges.has(ck)) {
      chartEdges.set(ck, { from: fromLabel, to: toLabel, label: labelStr });
    }
    chartOutPresent.add(fromLabel);
  }

  // Soundness rule: hiding steps cannot create artificial dead-ends for chart states that can step
  if (hiddenSteps.size > 0) {
    for (const label of modelOutCapable) {
      if (!chartOutPresent.has(label)) {
        throw new SoundnessError(`view.step() hid all outgoing transitions from "${label}"`);
      }
    }
  }

  // Render Mermaid stateDiagram-v2
  let chartMmd = null;
  if (!bugPathOnly || bugPaths.length > 0) {
    const idMap = new Map();
    let idx = 0;
    for (const label of chartStates.keys()) idMap.set(label, `S${idx++}`);

    const lines = ['stateDiagram-v2'];
    if (view?.title) lines.push(`  %% ${escapeMermaid(view.title)}`);
    for (const [label, bucket] of chartStates.entries()) {
      const sid = idMap.get(label);
      lines.push(`  state "${escapeMermaid(label)}" as ${sid}`);
      if (bucket.start) lines.push(`  [*] --> ${sid}`);
    }
    for (const edge of chartEdges.values()) {
      lines.push(`  ${idMap.get(edge.from)} --> ${idMap.get(edge.to)} : ${escapeMermaid(edge.label)}`);
    }

    const breaksIds = [];
    const mayBreakIds = [];
    for (const [label, bucket] of chartStates.entries()) {
      if (bucket.brokenCount === 0) continue;
      if (bucket.brokenCount === bucket.modelIds.length) breaksIds.push(idMap.get(label));
      else mayBreakIds.push(idMap.get(label));
    }
    if (breaksIds.length > 0) {
      lines.push('  classDef breaks fill:#ffecee,stroke:#e72e3b,stroke-width:2.5px,color:#cd2834');
      lines.push(`  class ${breaksIds.join(',')} breaks`);
    }
    if (mayBreakIds.length > 0) {
      lines.push('  classDef mayBreak fill:#fff3e6,stroke:#e8730c,stroke-width:2.5px,color:#b85a06');
      lines.push(`  class ${mayBreakIds.join(',')} mayBreak`);
    }
    chartMmd = `${lines.join('\n')}\n`;
  }

  // Build operator-readable report (fail-closed: PASS requires positive TLC completion evidence & zero checker errors)
  let verdict;
  let formalStatus;
  let exit;
  let unverifiedReason = null;

  if (brokenRules.length > 0) {
    verdict = 'FAIL';
    formalStatus = 'FAIL';
    exit = 1;
  } else if (checkerErrors.length > 0) {
    verdict = 'ERROR';
    formalStatus = 'FAIL';
    exit = 2;
  } else if (!hasTlcText) {
    verdict = 'UNVERIFIED';
    formalStatus = 'UNVERIFIED';
    exit = 2;
    unverifiedReason = 'DOT state graph provided without TLC verification output (--tlc-out); cannot certify PASS';
  } else if (!parsedOut.completedClean) {
    verdict = 'UNVERIFIED';
    formalStatus = 'UNVERIFIED';
    exit = 2;
    unverifiedReason = 'TLC output lacks completion confirmation ("Model checking completed. No error has been found."); truncated or incomplete run';
  } else {
    verdict = 'PASS';
    formalStatus = 'PASS';
    exit = 0;
  }

  const reportLines = [
    `# TLA+ Statechart Audit Report${view?.title ? ` — ${view.title}` : ''}`,
    '',
    `- **Verdict**: \`${verdict}\``,
    `- **Distinct states**: ${totalStates}${bugPathOnly ? ` (exceeds chart budget ${stateBudget}; rendered bug paths only)` : ''}`,
    `- **Broken rules**: ${brokenRules.length === 0 ? 'none' : brokenRules.map((r) => `\`${r}\``).join(', ')}`,
    `- **Checker errors**: ${checkerErrors.length === 0 ? 'none' : checkerErrors.length}`,
    `- **Hidden steps by view**: ${hiddenSteps.size}`,
    '',
  ];

  if (checkerErrors.length > 0) {
    reportLines.push('## Checker Errors (Run Did Not Complete Cleanly)', '');
    for (const err of checkerErrors) reportLines.push(`- ${err}`);
    reportLines.push('');
  }
  if (unverifiedReason) {
    reportLines.push('## Incomplete Verification Evidence', '', unverifiedReason, '');
  }

  if (bugPaths.length > 0) {
    reportLines.push('## Shortest Counterexample Paths', '');
    for (const bp of bugPaths) {
      reportLines.push(`### Rule Broken: \`${bp.rule}\` (${bp.length} step(s))`, '');
      const firstLabel = labelByStateId.get(bp.nodes[0]) ?? defaultStateLabel(graph.states.get(bp.nodes[0]).vars);
      reportLines.push(`1. Start at **${firstLabel}**`);
      bp.edges.forEach((e, i) => {
        const fromV = graph.states.get(e.from).vars;
        const toV = graph.states.get(e.to).vars;
        const act = view?.step ? view.step(e.action, fromV, toV) ?? e.action : e.action;
        const toLabel = labelByStateId.get(e.to) ?? defaultStateLabel(toV);
        reportLines.push(`${i + 2}. \`${act}\` -> **${toLabel}**`);
      });
      reportLines.push('', '> Mandatory replay: reproduce this exact step sequence against real Go/PG/TS code before filing a product bug.', '');
    }
  } else if (verdict === 'PASS') {
    reportLines.push('All checked invariants held across the explored state space.', '');
  }

  if (hiddenSteps.size > 0) {
    reportLines.push('## Steps Hidden by View', '');
    for (const h of [...hiddenSteps].sort()) reportLines.push(`- ${h}`);
    reportLines.push('');
  }

  const facts = {
    schema: 'jx.statechart_tla.v1',
    verdict,
    distinct_states: totalStates,
    chart_states: chartStates.size,
    chart_edges: chartEdges.size,
    bug_path_only: bugPathOnly,
    broken_rules: brokenRules,
    checker_errors: checkerErrors,
    unverified_reason: unverifiedReason,
    hidden_steps: [...hiddenSteps].sort(),
    bug_paths: bugPaths.map((bp) => ({
      rule: bp.rule,
      length: bp.length,
      steps: bp.edges.map((e) => e.action),
      states: bp.nodes.map((id) => labelByStateId.get(id)),
    })),
    proof_receipt_gate: {
      formal_check: {
        status: formalStatus,
        engine: 'tla-tlc',
        distinct_states: totalStates,
        broken_rules: brokenRules,
        checker_errors: checkerErrors,
      },
    },
  };

  return {
    exit,
    verdict,
    chartMmd,
    reportMd: `${reportLines.join('\n')}\n`,
    facts,
  };
}

// ============================================================================
// Lean 4 Audit & Chart Pipeline
// ============================================================================

function stripLeanComments(text) {
  let out = '';
  let i = 0;
  let blockDepth = 0;
  while (i < text.length) {
    const ch = text[i];
    const next = text[i + 1];
    if (blockDepth === 0 && ch === '-' && next === '-') {
      while (i < text.length && text[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '-') {
      blockDepth += 1;
      out += '  ';
      i += 2;
      continue;
    }
    if (blockDepth > 0 && ch === '-' && next === '/') {
      blockDepth -= 1;
      out += '  ';
      i += 2;
      continue;
    }
    out += blockDepth > 0 ? (ch === '\n' ? '\n' : ' ') : ch;
    i += 1;
  }
  return out;
}

export function extractLeanFactsFromSource(leanText, targetName, fileName = 'Proof.lean') {
  const clean = stripLeanComments(leanText);
  const lines = clean.split(/\r?\n/);
  const rawLines = leanText.split(/\r?\n/);

  const declRe = /^\s*(?:(unsafe|partial|private|protected)\s+)*(theorem|lemma|axiom|def|opaque)\s+([A-Za-z_][A-Za-z0-9_.']*)/;
  const nsRe = /^namespace\s+([A-Za-z_][A-Za-z0-9_.']*)\s*$/;
  const secRe = /^section(?:\s+([A-Za-z_][A-Za-z0-9_.']*))?\s*$/;
  const endRe = /^end(?:\s+([A-Za-z_][A-Za-z0-9_.']*))?\s*$/;
  const scopeStack = [];
  const decls = [];
  let current = null;

  const activeNamespacePrefix = () =>
    scopeStack
      .filter((s) => s.kind === 'namespace')
      .flatMap((s) => s.parts)
      .join('.');

  for (let i = 0; i < lines.length; i += 1) {
    const nsM = nsRe.exec(lines[i]);
    if (nsM) {
      if (current) {
        current.endLine = i;
        decls.push(current);
        current = null;
      }
      scopeStack.push({ kind: 'namespace', parts: nsM[1].split('.') });
      continue;
    }
    const secM = secRe.exec(lines[i]);
    if (secM) {
      if (current) {
        current.endLine = i;
        decls.push(current);
        current = null;
      }
      scopeStack.push({ kind: 'section', parts: secM[1] ? secM[1].split('.') : [] });
      continue;
    }
    const endM = endRe.exec(lines[i]);
    if (endM) {
      if (current) {
        current.endLine = i;
        decls.push(current);
        current = null;
      }
      if (!endM[1]) {
        scopeStack.pop();
      } else {
        const targetEnd = endM[1];
        for (let s = scopeStack.length - 1; s >= 0; s -= 1) {
          const full = scopeStack[s].parts.join('.');
          const tail = scopeStack[s].parts[scopeStack[s].parts.length - 1];
          if (full === targetEnd || tail === targetEnd) {
            scopeStack.splice(s, 1);
            break;
          }
        }
      }
      continue;
    }

    const m = declRe.exec(lines[i]);
    if (m) {
      if (current) {
        current.endLine = i;
        decls.push(current);
      }
      // Capture docstring immediately above declaration if present
      let doc = '';
      if (i > 0 && rawLines[i - 1].trim().endsWith('-/')) {
        for (let k = i - 1; k >= Math.max(0, i - 6); k -= 1) {
          if (rawLines[k].includes('/--')) {
            doc = rawLines
              .slice(k, i)
              .join(' ')
              .replace(/^.*\/--/, '')
              .replace(/-\/.*$/, '')
              .replace(/\s+/g, ' ')
              .trim();
            break;
          }
        }
      }
      const prefix = activeNamespacePrefix();
      const qualifiedName = prefix ? `${prefix}.${m[3]}` : m[3];
      current = {
        modifier: m[1] ?? null,
        kind: m[2],
        name: qualifiedName,
        doc,
        startLine: i + 1,
        endLine: lines.length,
        bodyLines: [lines[i]],
      };
    } else if (current) {
      current.bodyLines.push(lines[i]);
    }
  }
  if (current) decls.push(current);

  const declByName = new Map();
  for (const d of decls) declByName.set(d.name, d);

  // Resolve target by exact name or unique dotted suffix
  let target = declByName.get(targetName);
  if (!target) {
    const suffixMatches = decls.filter((d) => d.name.endsWith(`.${targetName}`));
    if (suffixMatches.length === 1) target = suffixMatches[0];
    else if (suffixMatches.length > 1) {
      throw new SoundnessError(`ambiguous theorem suffix "${targetName}": ${suffixMatches.map((d) => d.name).join(', ')}`);
    }
  }
  if (!target) {
    throw new SoundnessError(`theorem "${targetName}" not found in ${fileName}`);
  }
  if (target.modifier === 'unsafe' || !['theorem', 'lemma'].includes(target.kind)) {
    throw new SoundnessError(`target "${target.name}" must be a safe theorem or lemma (found ${target.modifier ?? ''} ${target.kind})`);
  }

  const allNames = [...declByName.keys()];
  const nodes = {};
  const customAxioms = new Set();

  for (const d of decls) {
    const body = d.bodyLines.join('\n');
    const deps = [];
    for (const other of allNames) {
      if (other === d.name) continue;
      const short = other.split('.').pop();
      const escaped = short.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`(?<![A-Za-z0-9_'])${escaped}(?![A-Za-z0-9_'])`).test(body)) deps.push(other);
    }

    const hasSorry = /\b(?:sorry|admit)\b/.test(body);
    const hasNative = /\b(?:native_decide|Lean\.ofReduceBool|Lean\.ofReduceNative)\b/.test(body);
    const isCustomAxiom = d.kind === 'axiom' && !ALLOWED_LEAN_AXIOMS.has(d.name);
    if (isCustomAxiom) customAxioms.add(d.name);

    const axioms = [];
    if (isCustomAxiom) axioms.push(d.name);
    if (hasSorry) axioms.push('sorryAx');
    if (hasNative) axioms.push('Lean.ofReduceBool');
    for (const std of ALLOWED_LEAN_AXIOMS) {
      if (new RegExp(`\\b${std.replace('.', '\\.')}\\b`).test(body)) axioms.push(std);
    }

    // Extract simple tactic steps after `:= by`
    const steps = [];
    const byIdx = body.indexOf(':= by');
    if (byIdx !== -1) {
      const tacticBody = body.slice(byIdx + 5).split(/\r?\n/);
      for (const rawT of tacticBody) {
        const t = rawT.trim();
        if (!t) continue;
        steps.push({
          tactic: t,
          status: /\b(?:sorry|admit)\b/.test(t)
            ? 'sorry'
            : /\b(?:native_decide|ofReduceBool)\b/.test(t)
              ? 'native'
              : 'proven',
        });
      }
    }

    nodes[d.name] = {
      name: d.name,
      kind: d.kind,
      doc: d.doc,
      line: d.startLine,
      deps,
      hasSorry,
      hasNative,
      isCustomAxiom,
      axioms,
      steps,
    };
  }

  // Keep only reachable subgraph from target
  const reachable = new Set();
  const stack = [target.name];
  while (stack.length > 0) {
    const cur = stack.pop();
    if (reachable.has(cur) || !nodes[cur]) continue;
    reachable.add(cur);
    for (const dep of nodes[cur].deps) stack.push(dep);
  }

  const subNodes = {};
  const collectedAxioms = new Set();
  for (const name of reachable) {
    subNodes[name] = nodes[name];
    for (const ax of nodes[name].axioms) collectedAxioms.add(ax);
  }

  return {
    schema: 'jx.statechart_lean_facts.v1',
    file: fileName,
    target: target.name,
    elaborated: false,
    nodes: subNodes,
    axioms: [...collectedAxioms].sort(),
    errors: [],
  };
}

function stripLeanLocPrefix(trimmedLine) {
  return trimmedLine.replace(/^(?:info:\s*)?(?:(?:[A-Za-z]:)?[^:\s][^:]*:\d+:\d+:\s*)?(?:info:\s*)?/, '');
}

function unwrapLeanPrintName(rawSubject) {
  const s = rawSubject.trim();
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) {
    return s.slice(1, -1);
  }
  return s;
}

export function parseLeanAxiomProbeOutput(
  output,
  targetName,
  { probeBegin = null, probeEnd = null, requireMarkers = false } = {},
) {
  const allLines = output.split(/\r?\n/);
  let searchLines = allLines;
  let isolated = false;
  const mustIsolate = requireMarkers || Boolean(probeBegin) || Boolean(probeEnd);

  if (mustIsolate) {
    if (!probeBegin || !probeEnd) {
      return {
        ok: false,
        isolated: false,
        axioms: [],
        errors: [`Lean axiom probe for "${targetName}" is missing required begin/end marker configuration`],
      };
    }
    const beginLines = [];
    const endLines = [];
    allLines.forEach((rawLine, idx) => {
      const normalized = stripLeanLocPrefix(rawLine.trim());
      if (normalized === probeBegin) beginLines.push(idx);
      if (normalized === probeEnd) endLines.push(idx);
    });
    if (beginLines.length === 0) {
      return {
        ok: false,
        isolated: false,
        axioms: [],
        errors: [`Lean axiom probe start marker missing for "${targetName}" (appended probe did not execute; e.g. early #exit)`],
      };
    }
    if (beginLines.length > 1) {
      return {
        ok: false,
        isolated: false,
        axioms: [],
        errors: [`Lean axiom probe start marker appeared ${beginLines.length} times for "${targetName}" (ambiguous output)`],
      };
    }
    if (endLines.length === 0) {
      return {
        ok: false,
        isolated: false,
        axioms: [],
        errors: [`Lean axiom probe for "${targetName}" was truncated before end marker`],
      };
    }
    if (endLines.length > 1) {
      return {
        ok: false,
        isolated: false,
        axioms: [],
        errors: [`Lean axiom probe end marker appeared ${endLines.length} times for "${targetName}" (ambiguous output)`],
      };
    }
    if (endLines[0] <= beginLines[0]) {
      return {
        ok: false,
        isolated: false,
        axioms: [],
        errors: [`Lean axiom probe markers out of order for "${targetName}"`],
      };
    }
    searchLines = allLines.slice(beginLines[0] + 1, endLines[0]);
    isolated = true;
  }

  const entries = [];
  for (const rawLine of searchLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const body = stripLeanLocPrefix(trimmed);
    const depMatch = /^(.+?)\s+depends on axioms:\s*\[([^\]]*)\]\s*$/.exec(body);
    if (depMatch) {
      const name = unwrapLeanPrintName(depMatch[1]);
      if (!name) continue;
      const axioms = depMatch[2]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      entries.push({ name, axioms });
      continue;
    }
    const noneMatch = /^(.+?)\s+does not depend on any axioms\.?\s*$/.exec(body);
    if (noneMatch) {
      const name = unwrapLeanPrintName(noneMatch[1]);
      if (!name) continue;
      entries.push({ name, axioms: [] });
    }
  }

  const targetMatches = entries.filter((e) => e.name === targetName);
  if (targetMatches.length === 0) {
    const seen = [...new Set(entries.map((e) => e.name))];
    const seenSuffix = seen.length > 0 ? ` (observed: ${seen.join(', ')})` : '';
    return {
      ok: false,
      isolated,
      axioms: [],
      errors: [`Lean elaboration produced no #print axioms result bound to exact target "${targetName}"${seenSuffix}`],
    };
  }
  if (targetMatches.length > 1) {
    return {
      ok: false,
      isolated,
      axioms: [],
      errors: [`Ambiguous Lean output: found ${targetMatches.length} #print axioms entries for target "${targetName}"`],
    };
  }
  return { ok: true, isolated, axioms: targetMatches[0].axioms, errors: [] };
}

export function elaborateLeanFile(leanPath, targetName) {
  const scratch = mkdtempSync(join(tmpdir(), 'jx-lean-elab-'));
  try {
    const srcText = readFileSync(leanPath, 'utf8');
    const probePath = join(scratch, basename(leanPath));
    const nonce = randomBytes(8).toString('hex');
    const probeBegin = `__JX_AXIOM_PROBE_BEGIN_${nonce}__`;
    const probeEnd = `__JX_AXIOM_PROBE_END_${nonce}__`;
    writeFileSync(
      probePath,
      `${srcText}\n\n#eval _root_.IO.println "${probeBegin}"\n#print axioms ${targetName}\n#eval _root_.IO.println "${probeEnd}"\n`,
    );
    const res = spawnSync('lean', [probePath], { encoding: 'utf8' });
    if (res.error) {
      return { available: false, reason: `lean binary unavailable (${res.error.message})` };
    }
    const combined = `${res.stdout ?? ''}\n${res.stderr ?? ''}`;
    if (res.signal || res.status !== 0) {
      const errors = [];
      for (const line of combined.split(/\r?\n/)) {
        const t = line.trim();
        if (t.length > 0) errors.push(t);
      }
      if (res.signal) {
        errors.unshift(`Lean process terminated by signal ${res.signal}`);
      } else if (errors.length === 0) {
        errors.push(`Lean elaboration exited with non-zero status ${res.status} without diagnostic output`);
      }
      return { available: true, ok: false, axioms: [], errors: errors.slice(0, 20) };
    }
    const parsed = parseLeanAxiomProbeOutput(combined, targetName, {
      probeBegin,
      probeEnd,
      requireMarkers: true,
    });
    if (!parsed.ok || !parsed.isolated) {
      return {
        available: true,
        ok: false,
        axioms: [],
        errors:
          parsed.errors.length > 0
            ? parsed.errors
            : [`Lean axiom probe for "${targetName}" was not isolated by start/end markers`],
      };
    }
    return { available: true, ok: true, axioms: parsed.axioms, errors: [] };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

export function compileLeanFacts(facts, { view = null, tactics = false, nodeBudget = DEFAULT_LEMMA_NODE_BUDGET } = {}) {
  const target = facts.target;
  const nodes = facts.nodes ?? {};
  if (!nodes[target]) {
    throw new SoundnessError(`facts.nodes missing target "${target}"`);
  }

  // Verify reachability completeness: every dependency reachable from target must exist in facts.nodes
  const reachableNames = new Set();
  const missingDeps = new Set();
  const walkStack = [target];
  while (walkStack.length > 0) {
    const cur = walkStack.pop();
    if (reachableNames.has(cur)) continue;
    reachableNames.add(cur);
    for (const dep of nodes[cur]?.deps ?? []) {
      if (!nodes[dep]) missingDeps.add(`${cur} -> ${dep}`);
      else if (!reachableNames.has(dep)) walkStack.push(dep);
    }
  }
  if (missingDeps.size > 0) {
    throw new SoundnessError(
      `incomplete Lean facts: missing reachable dependencies (${[...missingDeps].sort().join(', ')})`,
    );
  }

  // Compute transitive trust hazard and aggregate axioms across all reachable nodes
  const directHazard = new Map();
  const aggregatedAxioms = new Set(facts.axioms ?? []);
  for (const name of reachableNames) {
    const n = nodes[name];
    const nodeAxioms = n.axioms ?? [];
    for (const a of nodeAxioms) aggregatedAxioms.add(a);
    const hazards = [];
    if (n.hasSorry || nodeAxioms.includes('sorryAx')) hazards.push('sorry');
    if (n.hasNative || nodeAxioms.includes('Lean.ofReduceBool') || nodeAxioms.includes('Lean.ofReduceNative')) {
      hazards.push('native_decide');
    }
    if (
      n.isCustomAxiom ||
      nodeAxioms.some(
        (a) => !ALLOWED_LEAN_AXIOMS.has(a) && a !== 'sorryAx' && a !== 'Lean.ofReduceBool' && a !== 'Lean.ofReduceNative',
      )
    ) {
      hazards.push('custom_axiom');
    }
    directHazard.set(name, [...new Set(hazards)]);
  }

  const restsOnHazard = new Map();
  const shortestHazardPath = (start) => {
    const queue = [[start]];
    const seen = new Set([start]);
    while (queue.length > 0) {
      const path = queue.shift();
      const tail = path[path.length - 1];
      if (directHazard.get(tail)?.length) return path;
      for (const dep of nodes[tail]?.deps ?? []) {
        if (!seen.has(dep) && nodes[dep]) {
          seen.add(dep);
          queue.push([...path, dep]);
        }
      }
    }
    return null;
  };

  for (const name of reachableNames) {
    const p = shortestHazardPath(name);
    if (p) restsOnHazard.set(name, p);
  }

  // Apply view with strict soundness enforcement
  const hidden = new Set();
  const labels = new Map();
  for (const name of reachableNames) {
    const n = nodes[name];
    const info = {
      name,
      doc: n.doc ?? '',
      kind: n.kind,
      hazards: directHazard.get(name),
      dependsOnHazard: restsOnHazard.has(name),
    };
    const res = view?.lemma ? view.lemma(info) : undefined;
    const wantsHide = res === null || (res && typeof res === 'object' && res.hide === true);
    if (wantsHide) {
      if (name === target) {
        throw new SoundnessError(`view.lemma() cannot hide target theorem "${target}"`);
      }
      if (directHazard.get(name).length > 0 || restsOnHazard.has(name)) {
        throw new SoundnessError(
          `view.lemma() cannot hide unproven/axiom/native node "${name}" (${[...directHazard.get(name), ...(restsOnHazard.has(name) ? ['restsOnHazard'] : [])].join(', ')})`,
        );
      }
      hidden.add(name);
      continue;
    }
    const customLabel = typeof res === 'string' ? res : res?.label;
    labels.set(name, customLabel || (n.doc ? `${n.doc} (${name})` : name));
  }

  // Bridge transitive edges across hidden clean supporting lemmas
  const visibleNames = [...reachableNames].filter((n) => !hidden.has(n)).slice(0, nodeBudget);
  const visibleSet = new Set(visibleNames);
  const visibleEdges = [];
  const edgeSeen = new Set();

  for (const from of visibleNames) {
    const stack = [...(nodes[from].deps ?? [])];
    const visited = new Set();
    while (stack.length > 0) {
      const cur = stack.pop();
      if (visited.has(cur) || !nodes[cur]) continue;
      visited.add(cur);
      if (hidden.has(cur)) {
        for (const next of nodes[cur].deps ?? []) stack.push(next);
      } else if (visibleSet.has(cur)) {
        const key = `${from}->${cur}`;
        if (!edgeSeen.has(key)) {
          edgeSeen.add(key);
          const onHazard = restsOnHazard.has(from) && restsOnHazard.has(cur);
          visibleEdges.push({ from, to: cur, onHazard });
        }
      }
    }
  }

  // Render lemmas.mmd
  const idOf = new Map(visibleNames.map((n, i) => [n, `L${i}`]));
  const lemmaLines = ['flowchart TD'];
  if (view?.title) {
    const t = typeof view.title === 'string' ? view.title : view.title.lemmas;
    if (t) lemmaLines.push(`  %% ${escapeMermaid(t)}`);
  }
  lemmaLines.push('  %% Legend: Arrows mean uses');
  for (const name of visibleNames) {
    const id = idOf.get(name);
    const haz = directHazard.get(name);
    const tag = haz.length
      ? ` [${haz.join(', ')}]`
      : restsOnHazard.has(name)
        ? ' [depends on unproven gap]'
        : '';
    lemmaLines.push(`  ${id}["${escapeMermaid(labels.get(name) + tag)}"]`);
  }
  for (const e of visibleEdges) {
    const arrow = e.onHazard ? '==>' : '-->';
    lemmaLines.push(`  ${idOf.get(e.from)} ${arrow} ${idOf.get(e.to)}`);
  }

  const hazardIds = visibleNames.filter((n) => directHazard.get(n).length > 0).map((n) => idOf.get(n));
  const depHazardIds = visibleNames
    .filter((n) => directHazard.get(n).length === 0 && restsOnHazard.has(n))
    .map((n) => idOf.get(n));
  const provenIds = visibleNames.filter((n) => !restsOnHazard.has(n)).map((n) => idOf.get(n));

  if (hazardIds.length) {
    lemmaLines.push('  classDef hazard fill:#ffecee,stroke:#e72e3b,stroke-width:2.5px,color:#cd2834');
    lemmaLines.push(`  class ${hazardIds.join(',')} hazard`);
  }
  if (depHazardIds.length) {
    lemmaLines.push('  classDef rests fill:#fff3e6,stroke:#e8730c,stroke-width:2px,color:#b85a06');
    lemmaLines.push(`  class ${depHazardIds.join(',')} rests`);
  }
  if (provenIds.length && facts.elaborated === true) {
    lemmaLines.push('  classDef proven fill:#eefaf0,stroke:#22863a,stroke-width:1.5px,color:#176f2c');
    lemmaLines.push(`  class ${provenIds.join(',')} proven`);
  }
  const lemmasMmd = `${lemmaLines.join('\n')}\n`;

  // Render proof.mmd when target has tactic steps
  let proofMmd = null;
  const targetSteps = (nodes[target].steps ?? []).slice(0, DEFAULT_PROOF_BLOCK_BUDGET);
  if (targetSteps.length > 0) {
    const pl = ['flowchart TD'];
    pl.push(`  P0["${escapeMermaid(labels.get(target))}"]`);
    let prevNode = 'P0';
    targetSteps.forEach((st, idx) => {
      const pid = `P${idx + 1}`;
      const statusLabel =
        st.status === 'sorry'
          ? 'Unproven gap (sorry)'
          : st.status === 'native'
            ? 'Unchecked native_decide'
            : facts.elaborated === true
              ? 'Proven step'
              : 'Unelaborated step';
      const box = tactics ? `${statusLabel}: ${st.tactic}` : `${statusLabel} (#${idx + 1})`;
      pl.push(`  ${pid}["${escapeMermaid(box)}"]`);
      pl.push(`  ${prevNode} ${st.status === 'proven' ? '-->' : '==>'} ${pid}`);
      prevNode = pid;
    });
    proofMmd = `${pl.join('\n')}\n`;
  }

  const allAxioms = [...aggregatedAxioms].sort();
  const disallowedAxioms = allAxioms.filter((a) => !ALLOWED_LEAN_AXIOMS.has(a));
  const targetHazardPath = restsOnHazard.get(target) ?? null;
  const errors = facts.errors ?? [];
  const hasFinding = Boolean(targetHazardPath) || disallowedAxioms.length > 0 || errors.length > 0;
  const elaborated = facts.elaborated === true;

  let verdict;
  let formalStatus;
  let exit;
  let unverifiedReason = null;

  if (hasFinding) {
    verdict = 'FAIL';
    formalStatus = 'FAIL';
    exit = 1;
  } else if (!elaborated) {
    verdict = 'UNVERIFIED';
    formalStatus = 'UNVERIFIED';
    exit = 2;
    unverifiedReason =
      facts.unverified_reason ??
      'Static source scan only (Lean kernel elaboration & #print axioms did not run); cannot certify PASS';
  } else {
    verdict = 'PASS';
    formalStatus = 'PASS';
    exit = 0;
  }

  const reportLines = [
    `# Lean 4 Proof Audit Report — \`${target}\``,
    '',
    `- **Verdict**: \`${verdict}\``,
    `- **Kernel elaborated**: \`${elaborated}\``,
    `- **Axioms**: ${allAxioms.length === 0 ? 'none' : allAxioms.map((a) => `\`${a}\``).join(', ')}`,
    `- **Disallowed axioms / hazards**: ${disallowedAxioms.length === 0 ? 'none' : disallowedAxioms.map((a) => `\`${a}\``).join(', ')}`,
    `- **Clean supporting lemmas hidden by view**: ${hidden.size}`,
    '',
  ];

  if (unverifiedReason) {
    reportLines.push('## Incomplete Verification Evidence', '', unverifiedReason, '');
  }
  if (targetHazardPath) {
    reportLines.push('## Shortest Unproven / Disallowed Path', '');
    reportLines.push(targetHazardPath.map((n) => `\`${n}\``).join(' -> '), '');
  }
  if (errors.length > 0) {
    reportLines.push('## Lean Diagnostics', '');
    for (const e of errors) reportLines.push(`- ${e}`);
    reportLines.push('');
  }

  const outFacts = {
    ...facts,
    elaborated,
    axioms: allAxioms,
    verdict,
    disallowed_axioms: disallowedAxioms,
    unverified_reason: unverifiedReason,
    shortest_unproven_path: targetHazardPath,
    hidden_by_view: hidden.size,
    proof_receipt_gate: {
      formal_check: {
        status: formalStatus,
        engine: 'lean4',
        target,
        elaborated,
        axioms: allAxioms,
        disallowed_axioms: disallowedAxioms,
        errors,
      },
    },
  };

  return {
    exit,
    verdict,
    lemmasMmd,
    proofMmd,
    reportMd: `${reportLines.join('\n')}\n`,
    facts: outFacts,
  };
}

function ensureEmptyOutDir(outDir) {
  if (existsSync(outDir)) {
    const entries = readdirSync(outDir);
    if (entries.length > 0) {
      throw new SoundnessError(`--out directory must be new or empty: ${outDir}`);
    }
  } else {
    mkdirSync(outDir, { recursive: true });
  }
}

async function loadView(viewPath) {
  if (!viewPath) return null;
  const abs = resolve(viewPath);
  if (!existsSync(abs)) throw new SoundnessError(`--view file not found: ${abs}`);
  return import(pathToFileURL(abs).href);
}

function runLiveTlc(specPath, cfgPath, scratchDir) {
  const dotPath = join(scratchDir, 'states.dot');
  const tlcJar = process.env.TLC_JAR;
  let res;
  if (tlcJar && existsSync(tlcJar)) {
    const args = ['-cp', tlcJar, 'tlc2.TLC', '-workers', '1', '-dump', 'dot,actionlabels', dotPath];
    if (cfgPath) args.push('-config', cfgPath);
    args.push(specPath);
    res = spawnSync('java', args, { encoding: 'utf8' });
  } else {
    const args = ['-workers', '1', '-dump', 'dot,actionlabels', dotPath];
    if (cfgPath) args.push('-config', cfgPath);
    args.push(specPath);
    res = spawnSync('tlc', args, { encoding: 'utf8' });
  }
  if (res.error) {
    throw new SoundnessError(
      `TLC runner unavailable (${res.error.message}). Install tlc / set TLC_JAR, or pass --dot / --tlc-out for offline compilation.`,
    );
  }
  const tlcText = `${res.stdout ?? ''}\n${res.stderr ?? ''}`;
  const dotText = existsSync(dotPath) ? readFileSync(dotPath, 'utf8') : '';
  return { dotText, tlcText, exitCode: res.signal ? -1 : res.status };
}

function parseArgs(argv) {
  const opts = {
    positional: [],
    config: null,
    view: null,
    out: null,
    dot: null,
    tlcOut: null,
    facts: null,
    tactics: false,
    staticOnly: false,
    budget: DEFAULT_TLA_STATE_BUDGET,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--config') opts.config = resolve(argv[++i]);
    else if (a === '--view') opts.view = resolve(argv[++i]);
    else if (a === '--out') opts.out = resolve(argv[++i]);
    else if (a === '--dot') opts.dot = resolve(argv[++i]);
    else if (a === '--tlc-out') opts.tlcOut = resolve(argv[++i]);
    else if (a === '--facts') opts.facts = resolve(argv[++i]);
    else if (a === '--tactics') opts.tactics = true;
    else if (a === '--static-only') opts.staticOnly = true;
    else if (a === '--budget') opts.budget = Number(argv[++i]);
    else if (a === '--help' || a === '-h') {
      console.log(
        [
          'Usage:',
          '  TLA+ live:    jx-statechart.mjs SPEC.tla [--config FILE] [--view FILE] --out DIR',
          '  TLA+ offline: jx-statechart.mjs --dot states.dot --tlc-out tlc.out [--view FILE] --out DIR',
          '  Lean 4:       jx-statechart.mjs FILE.lean THEOREM [--view FILE] [--tactics] [--static-only] --out DIR',
          '  Lean offline: jx-statechart.mjs --facts facts.json [--view FILE] [--tactics] --out DIR',
        ].join('\n'),
      );
      process.exit(0);
    } else if (a.startsWith('--')) {
      throw new SoundnessError(`Unknown flag: ${a}`);
    } else {
      opts.positional.push(a);
    }
  }
  return opts;
}

if (import.meta.main) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    const view = await loadView(opts.view);
    const first = opts.positional[0];
    const ext = first ? extname(first).toLowerCase() : '';

    if (ext === '.lean' || opts.facts) {
      if (opts.config) throw new SoundnessError('--config applies only to TLA+ specs');
      let facts;
      if (opts.facts) {
        facts = JSON.parse(readFileSync(opts.facts, 'utf8'));
      } else {
        const theorem = opts.positional[1];
        if (!theorem) throw new SoundnessError('Lean mode requires FILE.lean THEOREM');
        const leanPath = resolve(first);
        facts = extractLeanFactsFromSource(readFileSync(leanPath, 'utf8'), theorem, basename(leanPath));
        if (!opts.staticOnly) {
          const elab = elaborateLeanFile(leanPath, facts.target);
          if (elab.available) {
            if (elab.ok) {
              facts.elaborated = true;
              facts.axioms = [...new Set([...facts.axioms, ...elab.axioms])].sort();
            } else {
              facts.elaborated = false;
              facts.errors =
                elab.errors.length > 0
                  ? elab.errors
                  : ['Lean elaboration failed without diagnostic output'];
            }
          } else {
            facts.elaborated = false;
            facts.unverified_reason = `${elab.reason}; generated static preview charts only (cannot certify PASS)`;
          }
        } else {
          facts.elaborated = false;
          facts.unverified_reason = '--static-only requested; Lean kernel elaboration did not run (cannot certify PASS)';
        }
      }
      const res = compileLeanFacts(facts, { view, tactics: opts.tactics });
      const outDir = opts.out ?? resolve(`${facts.target.split('.').pop()}-proof`);
      ensureEmptyOutDir(outDir);
      writeFileSync(join(outDir, 'lemmas.mmd'), res.lemmasMmd);
      if (res.proofMmd) writeFileSync(join(outDir, 'proof.mmd'), res.proofMmd);
      writeFileSync(join(outDir, 'report.md'), res.reportMd);
      writeFileSync(join(outDir, 'facts.json'), `${JSON.stringify(res.facts, null, 2)}\n`);
      console.log(`[${res.verdict}] Lean 4 statechart written to ${outDir}`);
      process.exit(res.exit);
    }

    if (ext === '.tla' || opts.dot || opts.tlcOut) {
      if (opts.tactics) throw new SoundnessError('--tactics applies only to Lean 4 files');
      if (!opts.out) throw new SoundnessError('--out DIR is required for TLA+ mode');
      ensureEmptyOutDir(opts.out);
      let dotText = opts.dot ? readFileSync(opts.dot, 'utf8') : '';
      let tlcText = opts.tlcOut ? readFileSync(opts.tlcOut, 'utf8') : '';
      let tlcExitCode = null;
      if (ext === '.tla' && !dotText && !tlcText) {
        const live = runLiveTlc(resolve(first), opts.config, opts.out);
        dotText = live.dotText;
        tlcText = live.tlcText;
        tlcExitCode = live.exitCode;
      }
      const res = compileTla({ dotText, tlcText, tlcExitCode, view, stateBudget: opts.budget });
      if (res.chartMmd) writeFileSync(join(opts.out, 'chart.mmd'), res.chartMmd);
      writeFileSync(join(opts.out, 'report.md'), res.reportMd);
      writeFileSync(join(opts.out, 'facts.json'), `${JSON.stringify(res.facts, null, 2)}\n`);
      if (tlcText) writeFileSync(join(opts.out, 'tlc.out'), tlcText);
      console.log(`[${res.verdict}] TLA+ statechart written to ${opts.out}`);
      process.exit(res.exit);
    }

    throw new SoundnessError('Provide SPEC.tla, FILE.lean THEOREM, --dot/--tlc-out, or --facts');
  } catch (err) {
    console.error(`[ERROR] ${err.message}`);
    process.exit(err.exitCode ?? 2);
  }
}

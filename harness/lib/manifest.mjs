import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const REQUIRED = ['batch', 'approvedBy', 'harness', 'model', 'rateTable', 'arms', 'tasks', 'seeds', 'caps', 'liveRuns'];

export function loadManifest(file) {
  const m = JSON.parse(readFileSync(file, 'utf8'));
  for (const k of REQUIRED) if (m[k] === undefined || m[k] === '') throw new Error(`manifest: missing ${k}`);
  if (!m.approvedBy) throw new Error('manifest: approvedBy is empty (REQ-1923)');
  m.hash = manifestHash(m);
  m.file = file;
  return m;
}

export function manifestHash(m) {
  const { hash, file, ...rest } = m;
  return createHash('sha256').update(canonical(rest)).digest('hex').slice(0, 16);
}

function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

/** Every cell of a batch, arms interleaved so no arm runs all before another (REQ-1912).
 *  An arm may carry its own `seeds` list (tier 2 arms run fewer seeds, REQ-1932); it must be a subset of m.seeds. */
export function cells(m) {
  const out = [];
  const arms = Object.keys(m.arms);
  for (const arm of arms) {
    const own = m.arms[arm].seeds;
    if (own && own.some((s) => !m.seeds.includes(s))) throw new Error(`manifest: arms.${arm}.seeds is not a subset of seeds`);
  }
  for (const seed of m.seeds) for (const task of m.tasks) for (const arm of arms) {
    const own = m.arms[arm].seeds;
    if (own && !own.includes(seed)) continue;
    out.push({ arm, task, seed, id: `${arm}-${task}-s${seed}` });
  }
  return out;
}

export function capsFor(m, arm) {
  const c = m.caps;
  const kit = m.arms[arm]?.name === 'builder-pipeline' || m.arms[arm]?.kit === true;
  return {
    maxTurns: c.maxTurns,
    maxBudgetUsd: kit && c.kitMaxBudgetUsd ? c.kitMaxBudgetUsd : c.maxBudgetUsd,
    maxMinutes: kit && c.kitMaxMinutes ? c.kitMaxMinutes : c.maxMinutes,
  };
}

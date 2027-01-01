#!/usr/bin/env node
/**
 * node harness/public/summarize.mjs <batchDir> [--json]
 *
 * Reads the Harbor jobs of a batch and writes <batchDir>/stats.json and <batchDir>/comparison.md. The
 * batch directory holds the manifest and a `jobs/` folder with one Harbor job per arm and seed, named
 * `<arm>-s<seed>` for the agent run and `<arm>-s<seed>-regrade` for the patch replay (benchmark D237, D240):
 *
 *   jobs/B-s1/<trial>/result.json          Harbor trial result: task_name, verifier_result.rewards, agent_result
 *   jobs/B-s1-regrade/<trial>/result.json  the same task re-graded from model.patch on a pristine image
 *   jobs/B-s1-g2/<trial>/result.json       a part of a job: the tasks of one repository group (disk-bound runs)
 *
 * `resolved` is the regrade's reward when a regrade job exists, else the run's own reward, and the source is
 * recorded per cell. Cost and tokens come from the run's agent_result. The planned tests are PT41 (bed validity),
 * PT39 (paired resolved difference with a bootstrap interval over tasks), PT40 (cost ratio) and PT42 (secondary
 * counts from the transcripts, when `harness/lib/usage.mjs` can read them). No dependency.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// a job may be split into parts (`B-s1-g2`: the tasks of repository group 2) when the images do not all fit on disk
const JOB = /^(.+?)-s(\d+)(-regrade)?(-g\d+)?(-r)?$/;  // `-r`: a re-run of the cells that hit an infrastructure error

export function readCells(batchDir) {
  const jobsDir = join(batchDir, 'jobs');
  if (!existsSync(jobsDir)) return [];
  const runs = new Map();
  for (const job of readdirSync(jobsDir).sort()) {
    const m = JOB.exec(job);
    if (!m) continue;
    const [, arm, seed, regrade] = m;
    for (const trial of readdirSync(join(jobsDir, job))) {
      const file = join(jobsDir, job, trial, 'result.json');
      if (!existsSync(file)) continue;
      const r = JSON.parse(readFileSync(file, 'utf8'));
      const task = String(r.task_name || '').split('/').pop();
      const key = `${arm}|${seed}|${task}`;
      const cell = runs.get(key) || { arm, seed: Number(seed), task, runReward: null, regradeReward: null, costUsd: null, inputTokens: null, outputTokens: null, cacheTokens: null, error: null, trial };
      const reward = rewardOf(r);
      if (regrade) cell.regradeReward = reward;
      else {
        cell.runReward = reward;
        const a = r.agent_result || {};
        cell.costUsd = num(a.cost_usd);
        cell.inputTokens = num(a.n_input_tokens);
        cell.cacheTokens = num(a.n_cache_tokens);
        cell.outputTokens = num(a.n_output_tokens);
        cell.error = r.exception_info?.exception_type || null;
        cell.commits = intFile(join(jobsDir, job, trial, 'agent', 'commits.txt'));
        cell.uncommitted = intFile(join(jobsDir, job, trial, 'agent', 'uncommitted.txt'));
      }
      runs.set(key, cell);
    }
  }
  return [...runs.values()].map((c) => ({
    ...c,
    resolved: c.regradeReward !== null ? c.regradeReward >= 1 : c.runReward !== null ? c.runReward >= 1 : null,
    verdictSource: c.regradeReward !== null ? 'regrade' : c.runReward !== null ? 'run' : 'missing',
  }));
}

function rewardOf(r) {
  const rewards = r.verifier_result?.rewards;
  if (!rewards || typeof rewards !== 'object') return null;
  const v = rewards.reward ?? Object.values(rewards)[0];
  return typeof v === 'number' ? v : v == null ? null : Number(v);
}
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
// agent/commits.txt and agent/uncommitted.txt: written by the agent class on a bed that grades the committed diff
const intFile = (file) => { if (!existsSync(file)) return null; const n = parseInt(readFileSync(file, 'utf8').trim(), 10); return Number.isFinite(n) ? n : null; };

// xorshift32 for the bootstrap: seeded so a reader gets the same interval from the same cells.
function rng(seed) {
  let x = seed >>> 0 || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}

export function bootstrapMean(values, { resamples = 10000, seed = 20261228 } = {}) {
  const n = values.length;
  if (!n) return { mean: null, lo: null, hi: null, n: 0 };
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const r = rng(seed);
  const means = new Float64Array(resamples);
  for (let i = 0; i < resamples; i++) {
    let s = 0;
    for (let j = 0; j < n; j++) s += values[Math.floor(r() * n)];
    means[i] = s / n;
  }
  means.sort();
  return { mean, lo: means[Math.floor(resamples * 0.025)], hi: means[Math.ceil(resamples * 0.975) - 1], n };
}

export function compute(allCells, manifest) {
  // a screening pass (public-04, D258) is reported apart and never enters the planned tests
  const screenSeed = manifest?.screenSeed ?? null;
  const cells = screenSeed === null ? allCells : allCells.filter((c) => c.seed !== screenSeed);
  const screen = screenSeed === null ? null : summarizeScreen(allCells.filter((c) => c.seed === screenSeed));
  const arms = [...new Set(cells.map((c) => c.arm))].sort();
  const tasks = [...new Set(cells.map((c) => c.task))].sort();
  const seeds = [...new Set(cells.map((c) => c.seed))].sort((a, b) => a - b);
  const perArm = {};
  for (const arm of arms) {
    const mine = cells.filter((c) => c.arm === arm);
    const graded = mine.filter((c) => c.resolved !== null);
    const costs = mine.map((c) => c.costUsd).filter((v) => v !== null);
    perArm[arm] = {
      cells: mine.length,
      graded: graded.length,
      resolved: graded.filter((c) => c.resolved).length,
      resolvedRate: graded.length ? graded.filter((c) => c.resolved).length / graded.length : null,
      meanCostUsd: costs.length ? costs.reduce((a, b) => a + b, 0) / costs.length : null,
      totalCostUsd: costs.reduce((a, b) => a + b, 0),
      errors: mine.filter((c) => c.error).length,
      // a bed that grades commits: cells that ended with no commit past the base, and cells with changes left uncommitted
      noCommit: mine.some((c) => c.commits !== null) ? mine.filter((c) => c.commits === 0).length : null,
      leftUncommitted: mine.some((c) => c.uncommitted !== null) ? mine.filter((c) => c.uncommitted > 0).length : null,
      verdictSources: mine.reduce((acc, c) => ((acc[c.verdictSource] = (acc[c.verdictSource] || 0) + 1), acc), {}),
    };
  }
  // per task: the mean over seeds of resolved (0/1) and of cost, for each arm; the paired difference is E minus B
  const kit = manifest?.kitArm || 'E';
  const base = manifest?.baseArm || 'B';
  const perTask = tasks.map((task) => {
    const row = { task };
    for (const arm of arms) {
      const mine = cells.filter((c) => c.arm === arm && c.task === task && c.resolved !== null);
      row[arm] = { resolved: mine.length ? mine.filter((c) => c.resolved).length / mine.length : null, n: mine.length,
        cost: avg(mine.map((c) => c.costUsd).filter((v) => v !== null)) };
    }
    return row;
  });
  const pairedTasks = perTask.filter((t) => t[kit]?.resolved != null && t[base]?.resolved != null && t[kit].n && t[base].n);
  const diffs = pairedTasks.map((t) => t[kit].resolved - t[base].resolved);
  const pt39 = bootstrapMean(diffs);
  const costPairs = perTask.filter((t) => t[kit]?.cost != null && t[base]?.cost != null);
  const ratio = costPairs.length ? sum(costPairs.map((t) => t[kit].cost)) / sum(costPairs.map((t) => t[base].cost)) : null;
  const costRatioBoot = bootstrapRatio(costPairs.map((t) => [t[kit].cost, t[base].cost]));
  const validity = manifest?.bedValidity === null ? null : manifest?.bedValidity || { arm: base, maxSolved: 21, of: 30 };
  const vArm = validity?.arm || base;
  const seed1Base = cells.filter((c) => c.arm === vArm && c.seed === seeds[0] && c.resolved !== null);
  const pt41 = validity === null
    ? { id: 'PT41', test: 'bed validity: read in an earlier batch on this bed', resolved: null, graded: null, verdict: 'not applicable' }
    : (() => {
      // public-04 (D261) states the bar as a rate of the frozen sample; earlier batches state it as a count
      const maxSolved = validity.maxSolvedRate !== undefined ? Math.floor(validity.maxSolvedRate * tasks.length) : validity.maxSolved;
      const of = validity.maxSolvedRate !== undefined ? tasks.length : validity.of;
      if (of === 0) return { id: 'PT41', test: 'bed validity: no sample was formed (see the screening pass)', resolved: null, graded: null, verdict: 'not applicable' };
      const solved = seed1Base.filter((c) => c.resolved).length;
      return { id: 'PT41', test: `bed validity: ${vArm} resolved at seed ${seeds[0] ?? 1}, at most ${maxSolved} of ${of}`,
        resolved: solved, graded: seed1Base.length,
        verdict: solved > maxSolved ? 'saturated' : seed1Base.length < of ? 'incomplete' : 'valid' };
    })();
  const second = manifest?.secondaryArm || null;
  const secondTasks = second ? perTask.filter((t) => t[second]?.resolved != null && t[base]?.resolved != null && t[second].n && t[base].n) : [];
  const pt43 = second ? bootstrapMean(secondTasks.map((t) => t[second].resolved - t[base].resolved)) : null;
  const rules = manifest?.keepRules || [];
  const costRule = rules.find((r) => r.id === 'PT40')?.max ?? 1.3;
  const planned = [
    pt41,
    { id: 'PT39', test: `${kit} minus ${base}, resolved per task (paired, ${pairedTasks.length} tasks)`, ...pt39,
      verdict: !pairedTasks.length ? 'no cells' : pt39.lo > 0 ? `benefit for ${kit}` : pt39.hi < 0 ? `loss for ${kit}` : 'no evidence (interval includes 0)' },
    { id: 'PT40', test: `${kit} over ${base} cost ratio on the same tasks (keep: at most ${costRule})`, ratio, ...costRatioBoot,
      verdict: ratio === null ? 'no cells' : ratio <= costRule ? 'met' : 'missed' },
  ];
  if (second) planned.push({ id: 'PT43', test: `${second} minus ${base}, resolved per task (paired, ${secondTasks.length} tasks; informative)`, ...pt43,
    verdict: !secondTasks.length ? 'no cells' : pt43.lo > 0 ? `benefit for ${second}` : pt43.hi < 0 ? `loss for ${second}` : 'no evidence (interval includes 0)' });
  return { batch: manifest?.batch || 'public-01', generatedAt: new Date().toISOString(), arms, seeds, tasks: tasks.length, cells: cells.length, screen, perArm, perTask, planned,
    outcome: screenOutcome(screen, manifest) ?? outcome(planned, kit, base, manifest?.outcomeRule || (manifest?.bedValidity?.continueWhenSaturated ? 'continue' : 'public-01')) };
}

/** D259: a screen that finds fewer failing tasks than the manifest's `screen.minSample` ends the batch with no kit cells. */
export function screenOutcome(screen, manifest) {
  const min = manifest?.screen?.minSample;
  if (!screen || min === undefined) return null;
  if (screen.graded < screen.cells) return `incomplete: the screening pass has ${screen.cells - screen.graded} cells without a verdict`;
  if (screen.failed.length < min) return `saturated at ${screen.cells} tasks: plain Claude Code failed ${screen.failed.length} of ${screen.cells} screened, under the ${min} the pre-registration needs for a sample; no kit cells ran (D259)`;
  return null;
}

function summarizeScreen(cells) {
  const graded = cells.filter((c) => c.resolved !== null);
  return { cells: cells.length, graded: graded.length, resolved: graded.filter((c) => c.resolved).length,
    failed: graded.filter((c) => c.resolved === false).map((c) => c.task).sort(),
    costUsd: cells.reduce((a, c) => a + (c.costUsd || 0), 0) };
}

function bootstrapRatio(pairs, resamples = 10000, seed = 20261228) {
  const n = pairs.length;
  if (!n) return { lo: null, hi: null };
  const r = rng(seed);
  const out = new Float64Array(resamples);
  for (let i = 0; i < resamples; i++) {
    let a = 0, b = 0;
    for (let j = 0; j < n; j++) { const p = pairs[Math.floor(r() * n)]; a += p[0]; b += p[1]; }
    out[i] = b ? a / b : NaN;
  }
  out.sort();
  return { lo: out[Math.floor(resamples * 0.025)], hi: out[Math.ceil(resamples * 0.975) - 1] };
}

/** The outcome wording of D240 (rule `public-01`) or D246 (rule `low-tier`), chosen by the planned tests and never
 *  by the reader. */
export function outcome(planned, kit = 'E', base = 'B', rule = 'public-01') {
  const by = Object.fromEntries(planned.map((p) => [p.id, p]));
  if (rule === 'low-tier') {
    if (by.PT39.verdict === 'no cells' || by.PT40.verdict === 'no cells') return 'incomplete: not every cell has a verdict';
    const solvedHeld = by.PT39.mean >= 0;
    if (solvedHeld && by.PT40.verdict === 'met') return `keep: ${kit} resolves no fewer tasks than ${base} and costs ${by.PT40.ratio.toFixed(2)} of it; the key becomes the default`;
    const why = [!solvedHeld ? `resolved ${by.PT39.mean.toFixed(3)} per task below ${base}` : null, by.PT40.verdict !== 'met' ? `cost ${by.PT40.ratio.toFixed(2)} of ${base}, bar ${by.PT40.test.match(/at most ([\d.]+)/)?.[1]}` : null].filter(Boolean).join('; ');
    return `key stays off: ${why}`;
  }
  if (by.PT41?.verdict === 'incomplete') return 'incomplete: the first seed of the plain arm has not finished';
  if (by.PT41?.verdict === 'saturated' && rule === 'continue') return `saturated-read-anyway: plain Claude Code resolved ${by.PT41.resolved} of ${by.PT41.graded} at seed 1 (the seed-0 failures were mostly chance); ${outcome(planned.filter((p) => p.id !== 'PT41'), kit, base, 'public-01')}`;
  if (by.PT41?.verdict === 'saturated') return `saturated: plain Claude Code resolved ${by.PT41.resolved} of ${by.PT41.graded} at seed 1; the bed is too easy for this question and no kit reading follows`;
  if (by.PT39.verdict.startsWith('benefit') && by.PT40.verdict === 'met') return `keep: a solve-rate benefit for ${kit} on this bed with cost within bound`;
  if (by.PT39.verdict.startsWith('no evidence') && by.PT40.verdict === 'met') return 'no measured solve-rate benefit on this bed, cost within bound';
  if (by.PT40.verdict === 'missed') return `cost missed: ${kit} costs ${by.PT40.ratio?.toFixed(2)} times ${base} on this bed; the version-3 cost items come first`;
  if (by.PT39.verdict.startsWith('loss')) return `loss: ${kit} resolves fewer tasks than ${base} on this bed`;
  return 'no verdict';
}

export function render(stats) {
  const L = [];
  L.push(`# ${stats.batch}: comparison`, '', `Generated ${stats.generatedAt} from ${stats.cells} cells over ${stats.tasks} tasks and seeds ${stats.seeds.join(', ')}.`, '');
  L.push('## Outcome', '', stats.outcome, '');
  if (stats.screen) L.push('## Screening pass (not part of the tests)', '', `${stats.screen.cells} cells, ${stats.screen.graded} graded, plain Claude Code resolved ${stats.screen.resolved}; ${stats.screen.failed.length} failing tasks; ${fmt(stats.screen.costUsd, 2)} USD.`, '');
  L.push('## Per arm', '', '| Arm | Cells | Graded | Resolved | Rate | Mean USD | Total USD | Errors | Verdict source |', '|---|---|---|---|---|---|---|---|---|');
  for (const [arm, a] of Object.entries(stats.perArm)) L.push(`| ${arm} | ${a.cells} | ${a.graded} | ${a.resolved} | ${fmt(a.resolvedRate, 2)} | ${fmt(a.meanCostUsd, 2)} | ${fmt(a.totalCostUsd, 2)} | ${a.errors} | ${JSON.stringify(a.verdictSources)} |`);
  if (Object.values(stats.perArm).some((a) => a.noCommit !== null)) {
    L.push('', 'Commits (the bed grades the committed diff): cells with no commit past the base, and cells that left changes uncommitted.', '', '| Arm | No commit | Left uncommitted |', '|---|---|---|');
    for (const [arm, a] of Object.entries(stats.perArm)) L.push(`| ${arm} | ${a.noCommit ?? '—'} | ${a.leftUncommitted ?? '—'} |`);
  }
  L.push('', '## Planned tests', '', '| Id | Test | Statistic | Verdict |', '|---|---|---|---|');
  for (const p of stats.planned) {
    const stat = p.id === 'PT41' ? `${p.resolved} of ${p.graded}` : p.id === 'PT39' || p.id === 'PT43' ? `mean ${fmt(p.mean, 3)} [${fmt(p.lo, 3)}, ${fmt(p.hi, 3)}]` : `${fmt(p.ratio, 2)} [${fmt(p.lo, 2)}, ${fmt(p.hi, 2)}]`;
    L.push(`| ${p.id} | ${p.test} | ${stat} | ${p.verdict} |`);
  }
  L.push('', '## Per task', '', `| Task | ${stats.arms.map((a) => `${a} resolved | ${a} USD`).join(' | ')} |`, `|---|${stats.arms.map(() => '---|---').join('|')}|`);
  for (const t of stats.perTask) L.push(`| ${t.task.replace(/^instance_/, '').slice(0, 60)} | ${stats.arms.map((a) => `${fmt(t[a]?.resolved, 2)} | ${fmt(t[a]?.cost, 2)}`).join(' | ')} |`);
  return L.join('\n') + '\n';
}

const fmt = (v, d) => (v === null || v === undefined || Number.isNaN(v) ? '—' : Number(v).toFixed(d));
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const avg = (xs) => (xs.length ? sum(xs) / xs.length : null);

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2];
  if (!dir) { console.error('usage: node harness/public/summarize.mjs <batchDir> [--json]'); process.exit(2); }
  const manifestPath = join(dir, 'manifest.json');
  const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
  const stats = compute(readCells(dir), manifest);
  writeFileSync(join(dir, 'stats.json'), JSON.stringify(stats, null, 2) + '\n');
  writeFileSync(join(dir, 'comparison.md'), render(stats));
  if (process.argv.includes('--json')) console.log(JSON.stringify(stats.planned, null, 2));
  else console.log(`${dir}: ${stats.cells} cells; ${stats.outcome}`);
}

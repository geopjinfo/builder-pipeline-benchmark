import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readCells, compute, bootstrapMean, outcome, screenOutcome, render } from './summarize.mjs';

function job(dir, name, cells) {
  for (const c of cells) {
    const trial = join(dir, 'jobs', name, `${c.task}__abc`);
    mkdirSync(trial, { recursive: true });
    writeFileSync(join(trial, 'result.json'), JSON.stringify({
      task_name: `swebench-pro/${c.task}`,
      verifier_result: { rewards: { reward: c.reward } },
      agent_result: { cost_usd: c.cost, n_input_tokens: 10, n_cache_tokens: 5, n_output_tokens: 3 },
    }));
  }
}

test('regrade reward wins over the run reward and the source is recorded', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pub-'));
  job(dir, 'B-s1', [{ task: 'instance_a__a-1', reward: 1, cost: 1 }, { task: 'instance_a__a-2', reward: 1, cost: 1 }]);
  job(dir, 'B-s1-regrade', [{ task: 'instance_a__a-1', reward: 0, cost: null }]);
  const cells = readCells(dir).sort((x, y) => x.task.localeCompare(y.task));
  assert.equal(cells.length, 2);
  assert.equal(cells[0].resolved, false);
  assert.equal(cells[0].verdictSource, 'regrade');
  assert.equal(cells[0].costUsd, 1);
  assert.equal(cells[1].resolved, true);
  assert.equal(cells[1].verdictSource, 'run');
});

test('planned tests: saturated bed stops the reading; a paired benefit reads keep', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pub-'));
  const tasks = Array.from({ length: 30 }, (_, i) => `instance_r__r-${String(i).padStart(2, '0')}`);
  job(dir, 'B-s1', tasks.map((t, i) => ({ task: t, reward: i < 12 ? 1 : 0, cost: 1 })));
  job(dir, 'E-s1', tasks.map((t, i) => ({ task: t, reward: i < 24 ? 1 : 0, cost: 1.2 })));
  const stats = compute(readCells(dir), { batch: 'public-01', bedValidity: { arm: 'B', maxSolved: 21, of: 30 } });
  assert.equal(stats.perArm.B.resolved, 12);
  assert.equal(stats.perArm.E.resolved, 24);
  const by = Object.fromEntries(stats.planned.map((p) => [p.id, p]));
  assert.equal(by.PT41.verdict, 'valid');
  assert.ok(by.PT39.lo > 0, 'interval excludes zero');
  assert.equal(by.PT40.verdict, 'met');
  assert.match(stats.outcome, /^keep/);

  const sat = mkdtempSync(join(tmpdir(), 'pub-'));
  job(sat, 'B-s1', tasks.map((t, i) => ({ task: t, reward: i < 28 ? 1 : 0, cost: 1 })));
  job(sat, 'E-s1', tasks.map((t) => ({ task: t, reward: 1, cost: 1 })));
  assert.match(compute(readCells(sat), {}).outcome, /^saturated/);
});

test('no evidence when the interval includes zero; cost missed names the ratio', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pub-'));
  const tasks = Array.from({ length: 30 }, (_, i) => `instance_r__r-${String(i).padStart(2, '0')}`);
  job(dir, 'B-s1', tasks.map((t, i) => ({ task: t, reward: i % 2, cost: 1 })));
  job(dir, 'E-s1', tasks.map((t, i) => ({ task: t, reward: (i + 1) % 2, cost: 2 })));
  const stats = compute(readCells(dir), {});
  const by = Object.fromEntries(stats.planned.map((p) => [p.id, p]));
  assert.match(by.PT39.verdict, /no evidence/);
  assert.equal(by.PT40.verdict, 'missed');
  assert.match(stats.outcome, /^cost missed: E costs 2.00 times B/);
});

test('bootstrap interval is seeded and brackets the mean', () => {
  const a = bootstrapMean([0, 1, 1, 0, 1, 1, 1, 0, 1, 1]);
  const b = bootstrapMean([0, 1, 1, 0, 1, 1, 1, 0, 1, 1]);
  assert.deepEqual(a, b);
  assert.ok(a.lo <= a.mean && a.mean <= a.hi);
  assert.equal(outcome([{ id: 'PT41', verdict: 'incomplete' }, { id: 'PT39', verdict: 'x' }, { id: 'PT40', verdict: 'x' }]), 'incomplete: the first seed of the plain arm has not finished');
});

test('low-tier rule: no bed validity, keep when solved holds and cost is under the bar', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pub-'));
  const tasks = Array.from({ length: 30 }, (_, i) => `instance_r__r-${String(i).padStart(2, '0')}`);
  job(dir, 'E-s1', tasks.map((t, i) => ({ task: t, reward: i < 20 ? 1 : 0, cost: 1 })));
  job(dir, 'E-low-s1', tasks.map((t, i) => ({ task: t, reward: i < 20 ? 1 : 0, cost: 0.8 })));
  const manifest = { kitArm: 'E-low', baseArm: 'E', bedValidity: null, outcomeRule: 'low-tier', keepRules: [{ id: 'PT40', max: 0.87 }] };
  const stats = compute(readCells(dir), manifest);
  const by = Object.fromEntries(stats.planned.map((p) => [p.id, p]));
  assert.equal(by.PT41.verdict, 'not applicable');
  assert.equal(by.PT40.verdict, 'met');
  assert.match(stats.outcome, /^keep: E-low resolves no fewer/);

  const miss = mkdtempSync(join(tmpdir(), 'pub-'));
  job(miss, 'E-s1', tasks.map((t, i) => ({ task: t, reward: i < 20 ? 1 : 0, cost: 1 })));
  job(miss, 'E-low-s1', tasks.map((t, i) => ({ task: t, reward: i < 18 ? 1 : 0, cost: 0.95 })));
  assert.match(compute(readCells(miss), manifest).outcome, /^key stays off: resolved -0.067 per task below E; cost 0.95 of E, bar 0.87/);
});

test('rule continue (public-04) reads the kit tests even when the plain arm saturates the sample', () => {
  const planned = [
    { id: 'PT41', verdict: 'saturated', resolved: 20, graded: 25 },
    { id: 'PT39', verdict: 'no evidence of a difference', mean: 0.02 },
    { id: 'PT40', verdict: 'met', ratio: 1.1, test: 'cost at most 1.3' },
  ];
  const o = outcome(planned, 'E', 'B', 'continue');
  assert.match(o, /^saturated-read-anyway: plain Claude Code resolved 20 of 25/);
  assert.match(o, /no measured solve-rate benefit on this bed, cost within bound$/);
  assert.match(outcome(planned, 'E', 'B', 'public-01'), /^saturated:/);
});

test('a screen under the minimum sample ends the batch with the D259 wording', () => {
  const m = { screen: { minSample: 15 } };
  const s = { cells: 200, graded: 200, resolved: 191, failed: Array(9).fill('t'), costUsd: 23 };
  assert.match(screenOutcome(s, m), /^saturated at 200 tasks: plain Claude Code failed 9 of 200 screened, under the 15/);
  assert.match(screenOutcome({ ...s, graded: 198 }, m), /^incomplete/);
  assert.equal(screenOutcome({ ...s, failed: Array(20).fill('t') }, m), null);
  assert.equal(screenOutcome(s, {}), null);
});

test('a secondary arm reads as PT43 and the commit counts are reported', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pub-'));
  const tasks = Array.from({ length: 15 }, (_, i) => `task-${String(i).padStart(2, '0')}`);
  job(dir, 'B-s1', tasks.map((t, i) => ({ task: t, reward: i < 6 ? 1 : 0, cost: 2 })));
  job(dir, 'E-s1', tasks.map((t, i) => ({ task: t, reward: i < 12 ? 1 : 0, cost: 3 })));
  job(dir, 'E-plain-s1', tasks.map((t, i) => ({ task: t, reward: i < 7 ? 1 : 0, cost: 2.2 })));
  mkdirSync(join(dir, 'jobs', 'B-s1', 'task-00__abc', 'agent'), { recursive: true });
  writeFileSync(join(dir, 'jobs', 'B-s1', 'task-00__abc', 'agent', 'commits.txt'), '0\n');
  writeFileSync(join(dir, 'jobs', 'B-s1', 'task-00__abc', 'agent', 'uncommitted.txt'), '3\n');
  const stats = compute(readCells(dir), { batch: 'deepswe-01', kitArm: 'E', baseArm: 'B', secondaryArm: 'E-plain', bedValidity: { arm: 'B', maxSolvedRate: 0.7 } });
  const by = Object.fromEntries(stats.planned.map((p) => [p.id, p]));
  assert.equal(by.PT41.verdict, 'valid');
  assert.match(by.PT39.verdict, /^benefit for E/);
  assert.equal(by.PT43.n, 15);
  assert.match(by.PT43.verdict, /no evidence/);
  assert.equal(stats.perArm.B.noCommit, 1);
  assert.equal(stats.perArm.B.leftUncommitted, 1);
  assert.equal(stats.perArm.E.noCommit, null);
  assert.match(render(stats), /No commit/);
});

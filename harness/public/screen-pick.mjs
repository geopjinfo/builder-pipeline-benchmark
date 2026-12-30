#!/usr/bin/env node
/**
 * node harness/public/screen-pick.mjs <batchDir> --order batches/public-04.screen-order.txt [--want 25] [--max 200]
 *   [--out batches/public-04.tasks.json]
 *
 * The frozen sample of batch public-04 (D258, D259): reads the screening job `jobs/B-s0` of <batchDir> (plain Claude
 * Code, one run per task, in the frozen screening order), walks the order and keeps every task the screen did not
 * resolve, until --want tasks are kept or --max tasks have been screened. The regrade job `jobs/B-s0-regrade` wins
 * over the run's own verdict when present. A task without a verdict stops the walk: the sample is frozen only when
 * every screened task is graded. Writes the tasks file and prints the stop rule that applied.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { readCells } from './summarize.mjs';

export function pick(cells, order, { want = 25, max = 200, screenSeed = 0 } = {}) {
  const byTask = new Map(cells.filter((c) => c.arm === 'B' && c.seed === screenSeed).map((c) => [c.task, c]));
  const kept = []; const screened = []; let stop = null;
  for (const id of order) {
    if (kept.length >= want) { stop = `want: ${want} failing tasks kept`; break; }
    if (screened.length >= max) { stop = `max: ${max} tasks screened`; break; }
    const c = byTask.get(id);
    if (!c || c.resolved === null) { stop = `pending: ${id} has no verdict yet`; break; }
    screened.push({ id, resolved: c.resolved, costUsd: c.costUsd, verdictSource: c.verdictSource });
    if (!c.resolved) kept.push(id);
  }
  if (stop === null) stop = `exhausted: the order has ${order.length} tasks`;
  return { kept, screened, stop, frozen: !stop.startsWith('pending') };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2);
  const dir = argv[0];
  const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
  const orderFile = opt('--order', 'batches/public-04.screen-order.txt');
  const out = opt('--out', 'batches/public-04.tasks.json');
  const want = Number(opt('--want', 25)); const max = Number(opt('--max', 200));
  if (!dir || !existsSync(orderFile)) { console.error('usage: screen-pick.mjs <batchDir> --order <file> [--want n] [--max n] [--out file]'); process.exit(2); }
  const order = readFileSync(orderFile, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean);
  const r = pick(readCells(dir), order, { want, max });
  const resolvedCount = r.screened.filter((s) => s.resolved).length;
  const doc = {
    batch: 'public-04', decision: 'D259', source: 'the screening job B-s0 of this batch over batches/public-04.screen-order.txt',
    rule: { want, max }, stop: r.stop, frozen: r.frozen,
    screened: r.screened.length, screenResolved: resolvedCount, screenCostUsd: r.screened.reduce((a, s) => a + (s.costUsd || 0), 0),
    tasks: r.kept.map((id) => ({ id })),
  };
  if (r.frozen) writeFileSync(out, JSON.stringify(doc, null, 2) + '\n');
  console.log(`${r.stop}; screened ${r.screened.length}, plain resolved ${resolvedCount}, kept ${r.kept.length}${r.frozen ? `; wrote ${out}` : '; sample not frozen'}`);
  process.exit(r.frozen ? 0 : 3);
}

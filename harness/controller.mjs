#!/usr/bin/env node
/**
 * node harness/controller.mjs run <manifest> --out <libraryBatchDir> [--kit <dir>] [--only <cellId,...>] [--no-judge] [--wait-window]
 *   --wait-window: on a usage-window rejection, sleep until the reset time and continue; without it the controller exits 3
 *   --prune: once a cell has its grader.json (and judge.json when judging), remove its grade/, weak/ and repo/node_modules
 *   (about 130 MB per cell; regenerable, never synced to the Library; D148). repo/ and the diff stay.
 * node harness/controller.mjs baseline <manifest> --out <dir>
 * node harness/controller.mjs regrade <manifest> --out <dir> [--kit <dir>] [--only a,b]
 *
 * The manifest's `testbed` key names the project under testbed/ (default ledger-api; the third bed is ledger-xl).
 * Resumable: a cell with a record.json and a grader.json is never run again (REQ-1903). Cells run liveRuns at a
 * time in manifest order (REQ-1912). Exit 3 on an empty approvedBy, 4 on a drift-gate mismatch, 5 when the bed is
 * saturated (GR5: with manifest.bedValidity, the control arm runs first over every task and seed; when PT4 then reads
 * `saturated`, no other arm starts unless bedValidity.continueWhenSaturated is true).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadManifest, cells } from './lib/manifest.mjs';
import { runCell } from './lib/worker.mjs';
import { gradeCell, computeBaseline } from './lib/grader.mjs';
import { judgeCell } from './lib/judge.mjs';
import { run } from './lib/sh.mjs';
import { statsFor } from './stats.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const argv = process.argv.slice(2);
const val = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const cmd = argv[0];
const manifestFile = argv[1];
if (!cmd || !manifestFile) { console.error('usage: controller.mjs run|baseline|regrade <manifest> --out <dir> [--kit <dir>] [--only a,b] [--no-judge] [--stub]'); process.exit(2); }

let m;
try { m = loadManifest(manifestFile); } catch (e) { console.error(`controller: ${e.message}`); process.exit(3); }
const out = resolve(val('--out', join(root, 'work', m.batch)));
const paths = { root, testbed: join(root, 'testbed', m.testbed || 'ledger-api'), tasks: join(root, 'tasks'), kit: val('--kit', process.env.BENCH_KIT_DIR || ''), npmCache: join(root, 'work', 'npm-cache') };
mkdirSync(out, { recursive: true });
mkdirSync(paths.npmCache, { recursive: true });
const log = (s) => { const line = `${new Date().toISOString()} ${s}`; console.log(line); writeFileSync(join(out, 'controller.log'), line + '\n', { flag: 'a' }); };

if (cmd === 'baseline') {
  const b = await computeBaseline(paths.testbed, paths.tasks, m.tasks, paths.npmCache, out);
  writeFileSync(join(out, 'baseline.json'), JSON.stringify(b, null, 2));
  log(`baseline: ${b.visible.length}/${b.visibleTotal} visible pass; hidden on base: ${JSON.stringify(b.hiddenOnBase)}`);
  process.exit(0);
}

writeFileSync(join(out, 'manifest.json'), JSON.stringify({ ...m, file: undefined }, null, 2));
if (!existsSync(join(out, 'baseline.json'))) {
  log('baseline: computing');
  writeFileSync(join(out, 'baseline.json'), JSON.stringify(await computeBaseline(paths.testbed, paths.tasks, m.tasks, paths.npmCache, out), null, 2));
}
paths.baseline = JSON.parse(readFileSync(join(out, 'baseline.json'), 'utf8'));

// drift gate (REQ-1914): the served model and the harness version must match the manifest. harness.name picks the
// binary: claude-code (default) or codex (D162; `codex --version` prints `codex-cli <version>`).
if (!process.env.BENCH_AGENT_CMD) {
  const codex = m.harness.name === 'codex';
  const v = await run(codex ? (process.env.BENCH_CODEX_BIN || 'codex') : (process.env.BENCH_CLAUDE_BIN || 'claude'), ['--version']);
  const version = v.out.trim().split(/\s+/).filter((w) => /\d/.test(w))[0] || v.out.trim().split(' ')[0];
  if (m.harness.version !== 'PIN_AT_LAUNCH' && version !== m.harness.version) { log(`drift: harness ${version} != manifest ${m.harness.version}`); process.exit(4); }
  if (m.harness.version === 'PIN_AT_LAUNCH') { m.harness.version = version; log(`pinned harness ${version}`); }
  writeFileSync(join(out, 'manifest.json'), JSON.stringify({ ...m, file: undefined }, null, 2));
}

const only = val('--only') ? new Set(val('--only').split(',')) : null;

// regrade: run the grader again over existing records (after a grader fix); agent runs and judge files are kept
if (cmd === 'regrade') {
  const done = cells(m).filter((c) => !only || only.has(c.id)).filter((c) => existsSync(join(out, 'runs', c.id, 'record.json')));
  log(`regrade ${m.batch}: ${done.length} cells`);
  for (const c of done) {
    const work = join(out, 'runs', c.id);
    // a pruned run (no repo/.git) cannot be regraded; its grader.json is left as it is instead of being overwritten as unmeasurable
    if (!existsSync(join(work, 'repo', '.git'))) { log(`${c.id}: no repo to regrade (pruned); grader.json kept`); continue; }
    const record = JSON.parse(readFileSync(join(work, 'record.json'), 'utf8'));
    const grade = await gradeCell(record, { ...paths, work }, m.tasks);
    log(`${c.id}: regraded solved=${grade.solved} hidden=${grade.hidden?.passed}/${grade.hidden?.total} regressions=${grade.regressions?.length} tampering=${grade.tampering?.length}`);
  }
  process.exit(0);
}
const judging = !argv.includes('--no-judge');
const pruning = argv.includes('--prune');
const notDone = (c) => !existsSync(join(out, 'runs', c.id, 'grader.json')) || (judging && !existsSync(join(out, 'runs', c.id, 'judge.json')));
const pending = (phase) => cells(m).filter((c) => !only || only.has(c.id)).filter((c) => !phase || phase(c)).filter(notDone);
let failures = 0, windows = 0;
// GR5: the control arm of the bed-validity test runs first, alone; the other arms start only when the bed is not saturated.
const control = m.bedValidity?.arm;
const phases = control && m.arms[control] ? [(c) => c.arm === control, (c) => c.arm !== control] : [null];
for (const [i, phase] of phases.entries()) {
  if (i === 1) {
    const pt4 = statsFor(out).planned.find((t) => t.id === 'PT4');
    const line = pt4 ? `PT4 ${control} solved rate ${pt4.mean?.toFixed(3)} [${pt4.lo?.toFixed(3)}, ${pt4.hi?.toFixed(3)}] over ${pt4.n} tasks: ${pt4.verdict}; saturated tasks ${JSON.stringify(pt4.saturatedTasks || [])}` : 'PT4 unmeasured';
    log(`bed validity gate: ${line}`);
    writeFileSync(join(out, 'bed-validity.json'), JSON.stringify({ checkedAt: new Date().toISOString(), pt4, continued: pt4?.verdict !== 'saturated' || !!m.bedValidity.continueWhenSaturated }, null, 2));
    if (pt4?.verdict === 'saturated' && !m.bedValidity.continueWhenSaturated) { log(`batch ${m.batch} stopped by the bed validity gate: the bed is saturated for arm ${control}; no other arm runs (set bedValidity.continueWhenSaturated to override)`); process.exit(5); }
  }
  await runPhase(phase);
}
log(`batch ${m.batch} finished, ${failures} controller errors, ${windows} usage-window pauses`);

async function runPhase(phase) {
for (;;) {
  const queue = pending(phase);
  log(`batch ${m.batch} (${m.hash}): ${queue.length} cells to run, ${m.liveRuns} live`);
  let live = 0, idx = 0, halt = null;
  await new Promise((done) => {
    const next = () => {
      while (!halt && live < m.liveRuns && idx < queue.length) {
        const c = queue[idx++]; live++;
        one(c).then((w) => { if (w && !halt) { halt = w; log(`${c.id}: USAGE WINDOW ${w.reason}; resets ${w.resetsAt || w.resetText || 'at an unknown time'}; no new cell starts`); } })
          .catch((e) => { failures++; log(`${c.id}: controller error ${e.message}`); })
          .finally(() => { live--; if (live === 0 && (halt || idx >= queue.length)) done(); else next(); });
      }
      if (queue.length === 0) done();
    };
    next();
  });
  if (!halt) break;
  windows++;
  const left = pending(phase).length;
  if (!argv.includes('--wait-window')) { log(`batch ${m.batch} paused by the usage window: ${left} cells left; run the same command again after ${halt.resetsAt || halt.resetText || 'the reset'} (or add --wait-window)`); process.exit(3); }
  const until = halt.resetsAt ? new Date(halt.resetsAt).getTime() + 90000 : Date.now() + 30 * 60000;
  log(`waiting until ${new Date(until).toISOString()} for the usage window (${left} cells left, pause ${windows})`);
  await new Promise((r) => setTimeout(r, Math.max(60000, until - Date.now())));
}
}

/** Runs, grades and judges one cell. Returns the window object when the usage window refused the agent or the judge. */
async function one(c) {
  const work = join(out, 'runs', c.id);
  mkdirSync(work, { recursive: true });
  let record;
  if (existsSync(join(work, 'record.json'))) { record = JSON.parse(readFileSync(join(work, 'record.json'), 'utf8')); log(`${c.id}: record exists, grading only`); }
  else {
    log(`${c.id}: start`); record = await runCell(c, m, { ...paths, work }, log); log(`${c.id}: agent stop=${record.stop} turns=${record.turns} cost=${record.costUsd}`);
    if (record.stop === 'window') {
      // not a run: keep the evidence under another name, leave no record.json, so the cell runs again after the reset
      const tag = `window-${record.endedAt.replace(/[:.]/g, '-')}`;
      renameSync(join(work, 'record.json'), join(work, `${tag}.record.json`));
      if (existsSync(join(work, 'transcript.jsonl'))) renameSync(join(work, 'transcript.jsonl'), join(work, `${tag}.transcript.jsonl`));
      if (existsSync(join(work, 'agent.stderr.log'))) renameSync(join(work, 'agent.stderr.log'), join(work, `${tag}.agent.stderr.log`));
      return record.window;
    }
  }
  const wantModel = m.arms[c.arm]?.model || m.model; // an arm may pin its own model (model parity arms A+ and E+, D153)
  if (record.modelSeen && wantModel !== 'PIN_AT_LAUNCH' && modelId(record.modelSeen) !== modelId(wantModel)) log(`${c.id}: DRIFT served model ${record.modelSeen} != ${wantModel}`);
  let grade;
  if (existsSync(join(work, 'grader.json'))) { grade = JSON.parse(readFileSync(join(work, 'grader.json'), 'utf8')); log(`${c.id}: grade exists, judging only`); }
  else { grade = await gradeCell(record, { ...paths, work }, m.tasks); log(`${c.id}: graded solved=${grade.solved} hidden=${grade.hidden?.passed}/${grade.hidden?.total} regressions=${grade.regressions?.length}`); }
  if (judging) { const j = await judgeCell(record, grade, { ...paths, work }, m); log(`${c.id}: judged ${j.status}`); if (j.status === 'window') return j.window; }
  if (pruning) prune(work, c.id);
  return null;
}

/** Removes the regenerable clones of a finished cell (D148): grade/, weak/ and the agent repo's node_modules. */
function prune(work, id) {
  let n = 0;
  for (const d of ['grade', 'weak', join('repo', 'node_modules')]) { const p = join(work, d); if (existsSync(p)) { rmSync(p, { recursive: true, force: true }); n++; } }
  if (n) log(`${id}: pruned ${n} folder(s)`);
}

/** A gateway may serve the model as `<provider>/<id>`; the id after the last slash is what the manifest pins. */
function modelId(x) { return String(x).split('/').at(-1); }

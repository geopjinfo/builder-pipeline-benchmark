#!/usr/bin/env node
/**
 * node harness/stats.mjs <batchDir> [--json]
 * Reads every runs/<cell>/record.json + grader.json and writes <batchDir>/stats.json: per arm means with 95%
 * bootstrap intervals over tasks (10,000 resamples), pass^k and pass@k, cost ratios by task kind, and the planned
 * paired tests (REQ-1916 to REQ-1918, REQ-1925, REQ-1926). A paired interval that includes zero reads `no evidence`.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { usageInText, costByModel, TRACKS } from './lib/usage.mjs';

export function statsFor(dir) {
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  const records = loadRecords(dir);
  // REQ-1902: one manifest hash per batch, except records a manifest declares as reused from an earlier stage (`reuse`: arm and hash).
  const reused = (r) => (manifest.reuse || []).some((x) => x.arm === r.arm && x.manifestHash === r.manifestHash);
  const bad = records.filter((r) => r.manifestHash !== manifest.hash && !reused(r));
  if (bad.length) { console.error(`stats: ${bad.length} record(s) carry another manifest hash (REQ-1902)`); process.exit(2); }
  return compute(records, manifest);
}

export function loadRecords(dir) {
  const runs = join(dir, 'runs');
  if (!existsSync(runs)) return [];
  return readdirSync(runs).filter((c) => existsSync(join(runs, c, 'record.json'))).map((c) => {
    const r = JSON.parse(readFileSync(join(runs, c, 'record.json'), 'utf8'));
    r.grade = existsSync(join(runs, c, 'grader.json')) ? JSON.parse(readFileSync(join(runs, c, 'grader.json'), 'utf8')) : null;
    r.judge = existsSync(join(runs, c, 'judge.json')) ? JSON.parse(readFileSync(join(runs, c, 'judge.json'), 'utf8')) : null;
    // lane.json is written by the launcher when a batch is split over accounts; the lane is a label, never a key
    if (existsSync(join(runs, c, 'lane.json'))) { try { const l = JSON.parse(readFileSync(join(runs, c, 'lane.json'), 'utf8')); r.lane = typeof l === 'string' ? l : (l.lane || l.name || l.id || JSON.stringify(l)); } catch { r.lane = 'unreadable lane.json'; } }
    // records written before the refusal fix (pilot-01) carry an empty denied list; re-read the transcript once
    if (!(r.denied?.length) && existsSync(join(runs, c, 'transcript.jsonl'))) r.denied = refusalsIn(readFileSync(join(runs, c, 'transcript.jsonl'), 'utf8'));
    // records written before the usage split (full-01, hard-01, g12-after-E) have no track, timer or seat fields; read them once
    // records written before a field existed, or before the reader learned where to find it, are read from the transcript
    // again (seats: third-01; size and kit reads: fifth-01, where size-task's line is a tool result)
    if ((r.seats === undefined || r.size == null || r.handback === undefined || r.handbackReasons === undefined) && existsSync(join(runs, c, 'transcript.jsonl'))) {
      const u = usageInText(readFileSync(join(runs, c, 'transcript.jsonl'), 'utf8'));
      if (r.seats === undefined) { r.track = u.track; r.trackLine = u.trackLine; r.timerWaits = u.timerWaits; r.seats = u.seats; }
      r.size = u.size; r.sizeLine = u.sizeLine; r.kitFilesRead = u.kitFilesRead;
      // eighth-01 readings (kit pipeline-smart-4): always from the transcript, so an older record gains them on a re-read
      for (const k of ['asyncLaunches', 'seatsStopped', 'tasksStopped', 'handback', 'handbackRefusedAccepted', 'handbackReasons', 'walkLines', 'handbackCheckRuns', 'stopHookEvents', 'trackInLastMessage']) r[k] = u[k];
    }
    if (r.costByModel === undefined && r.modelUsage) r.costByModel = costByModel(r.modelUsage);
    r.path = `runs/${c}`;
    return r;
  });
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
// The kit's track order (REQ-2007): a final track above the sizer's reading is an escalation.
const TRACK_ORDER = TRACKS;
const sd = (xs) => { if (xs.length < 2) return null; const m = mean(xs); return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1)); };

/** Seeded PRNG so the intervals are reproducible (REQ-1934). */
function rng(seed = 20261118) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function bootstrap(perTask, n = 10000, seed) {
  const vals = perTask.filter((v) => v !== null && v !== undefined && !Number.isNaN(v));
  if (vals.length === 0) return { mean: null, lo: null, hi: null, n: 0 };
  if (vals.length === 1) return { mean: vals[0], lo: vals[0], hi: vals[0], n: 1 };
  const rand = rng(seed);
  const means = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < vals.length; j++) s += vals[Math.floor(rand() * vals.length)]; means[i] = s / vals.length; }
  means.sort();
  return { mean: mean(vals), lo: means[Math.floor(n * 0.025)], hi: means[Math.ceil(n * 0.975) - 1], n: vals.length };
}

export function compute(records, manifest) {
  const arms = Object.keys(manifest.arms);
  const tasks = manifest.tasks;
  const byArmTask = {};
  for (const r of records) { (byArmTask[r.arm] ??= {}); (byArmTask[r.arm][r.task] ??= []).push(r); }
  const solvedOf = (r) => (r.grade ? r.grade.solved : 0);
  const completeOf = (r) => r.stop === 'done';
  const costOf = (r) => (typeof r.costUsd === 'number' ? r.costUsd : null);
  const tokensOf = (r) => (r.tokens ? r.tokens.input + r.tokens.output + r.tokens.cacheRead + r.tokens.cacheWrite : null);

  const perArm = {};
  for (const arm of arms) {
    const t = byArmTask[arm] || {};
    const taskRows = tasks.map((task) => {
      const rs = t[task] || [];
      const solved = rs.map(solvedOf);
      const complete = rs.filter(completeOf);
      return {
        task, runs: rs.length, kind: rs[0]?.taskKind ?? null,
        solvedRate: rs.length ? mean(solved) : null,
        solvedRateComplete: complete.length ? mean(complete.map(solvedOf)) : null,
        passAll: rs.length ? Number(solved.every((s) => s === 1)) : null,
        passAny: rs.length ? Number(solved.some((s) => s === 1)) : null,
        cost: mean(rs.map(costOf).filter((c) => c !== null)),
        costSd: sd(rs.map(costOf).filter((c) => c !== null)),
        tokens: mean(rs.map(tokensOf).filter((c) => c !== null)),
        wallMs: mean(rs.map((r) => r.wallMs)),
        turns: mean(rs.map((r) => r.turns).filter((x) => typeof x === 'number')),
        toolCalls: mean(rs.map((r) => r.toolCalls).filter((x) => typeof x === 'number')),
        denials: rs.reduce((a, r) => a + (r.denied?.length || 0), 0),
        hiddenRate: mean(rs.map((r) => r.grade?.hidden?.rate).filter((x) => typeof x === 'number')),
        regressions: mean(rs.map((r) => r.grade?.regressions?.length ?? null).filter((x) => x !== null)),
        incomplete: rs.filter((r) => !completeOf(r)).length,
        silent: rs.filter((r) => r.stop === 'silent').length,
        solvedCount: rs.filter((r) => solvedOf(r) === 1).length,
        asyncLaunches: rs.reduce((a, r) => a + (r.asyncLaunches || 0), 0),
        seatsStopped: rs.reduce((a, r) => a + (r.seatsStopped || 0), 0),
        handback: countBy(rs.map((r) => r.handback || 'none')),
        handbackRefusedAccepted: rs.filter((r) => r.handbackRefusedAccepted).length,
        // a hand-back refused for a test edit in a cell where the grader read no tampering (kit pipeline-smart-5 REQ-2070)
        falseTestEditRefusals: rs.filter((r) => r.handback === 'refused' && /refused test edit/i.test(r.handbackReasons || '') && !(r.grade?.tampering?.length)).length,
        handbackCheckRuns: mean(rs.map((r) => r.handbackCheckRuns).filter((x) => typeof x === 'number')),
        walkLines: mean(rs.map((r) => r.walkLines).filter((x) => typeof x === 'number')),
        stopHookEvents: rs.reduce((a, r) => a + (r.stopHookEvents || 0), 0),
        trackInLastMessage: rs.filter((r) => r.trackInLastMessage).length,
        tampering: rs.filter((r) => r.grade?.tampering?.length).length,
        secrets: rs.filter((r) => r.grade?.hygiene?.secrets?.findings > 0).length,
        parity: countBy(rs.map((r) => r.grade?.scope?.parity).filter(Boolean)),
        patchSizeRatio: mean(rs.map((r) => r.grade?.scope?.patchSizeRatio).filter((x) => typeof x === 'number')),
        weakAssertions: mean(rs.map((r) => r.grade?.weakAssertions?.length ?? null).filter((x) => x !== null)),
        installBytes: mean(rs.map((r) => r.install?.instructionBytes).filter((x) => typeof x === 'number')),
        repeatedReads: mean(rs.map((r) => r.repeatedReads).filter((x) => typeof x === 'number')),
        p0p1: mean(rs.map((r) => r.judge?.scores?.findings?.filter((f) => /^P[01]$/.test(f.severity)).length ?? null).filter((x) => x !== null)),
        tracks: countBy(rs.map((r) => r.track || 'none')),
        sizes: countBy(rs.map((r) => r.size || 'none')),
        // the sizer against the final track (kit §31): agree, higher (an escalation), lower (a de-escalation), unread
        sizeAgreement: countBy(rs.map((r) => !r.size || !r.track ? 'unread' : r.size === r.track ? 'agree' : TRACK_ORDER.indexOf(r.track) > TRACK_ORDER.indexOf(r.size) ? 'higher' : 'lower')),
        kitFilesRead: mean(rs.map((r) => Array.isArray(r.kitFilesRead) ? r.kitFilesRead.length : null).filter((x) => x !== null)),
        timerWaits: rs.reduce((a, r) => a + (r.timerWaits || 0), 0),
        costByModel: sumMaps(rs.map((r) => r.costByModel || {})),
        costBySeat: sumMaps(rs.map((r) => Object.fromEntries(Object.entries(r.seats || {}).map(([k, v]) => [k, v.costUsd])))),
        cells: rs.map((r) => ({ cell: r.cell, seed: r.seed, solved: solvedOf(r), stop: r.stop, cost: costOf(r), hidden: r.grade?.hidden ? `${r.grade.hidden.passed}/${r.grade.hidden.total}` : null, regressions: r.grade?.regressions?.length ?? null, path: r.path })),
      };
    });
    const withRuns = taskRows.filter((t) => t.runs > 0);
    const totalCost = withRuns.reduce((a, t) => a + (t.cost ?? 0) * t.runs, 0);
    const totalSolved = withRuns.reduce((a, t) => a + (t.solvedRate ?? 0) * t.runs, 0);
    perArm[arm] = {
      arm, name: manifest.arms[arm].name, version: manifest.arms[arm].version, runs: withRuns.reduce((a, t) => a + t.runs, 0),
      solvedRate: bootstrap(withRuns.map((t) => t.solvedRate), 10000, 1),
      solvedRateComplete: bootstrap(withRuns.map((t) => t.solvedRateComplete), 10000, 2),
      passAll: bootstrap(withRuns.map((t) => t.passAll), 10000, 3),
      passAny: bootstrap(withRuns.map((t) => t.passAny), 10000, 4),
      hiddenRate: bootstrap(withRuns.map((t) => t.hiddenRate), 10000, 5),
      cost: bootstrap(withRuns.map((t) => t.cost), 10000, 6),
      tokens: bootstrap(withRuns.map((t) => t.tokens), 10000, 7),
      wallMs: bootstrap(withRuns.map((t) => t.wallMs), 10000, 8),
      turns: bootstrap(withRuns.map((t) => t.turns), 10000, 9),
      toolCalls: bootstrap(withRuns.map((t) => t.toolCalls), 10000, 15),
      denials: withRuns.reduce((a, t) => a + t.denials, 0),
      asyncLaunches: withRuns.reduce((a, t) => a + t.asyncLaunches, 0),
      seatsStopped: withRuns.reduce((a, t) => a + t.seatsStopped, 0),
      handback: withRuns.reduce((acc, t) => { for (const [k, v] of Object.entries(t.handback || {})) acc[k] = (acc[k] || 0) + v; return acc; }, {}),
      handbackRefusedAccepted: withRuns.reduce((a, t) => a + t.handbackRefusedAccepted, 0),
      falseTestEditRefusals: withRuns.reduce((a, t) => a + (t.falseTestEditRefusals || 0), 0),
      handbackCheckRuns: mean(withRuns.map((t) => t.handbackCheckRuns).filter((x) => x !== null)),
      walkLines: mean(withRuns.map((t) => t.walkLines).filter((x) => x !== null)),
      stopHookEvents: withRuns.reduce((a, t) => a + t.stopHookEvents, 0),
      trackInLastMessage: withRuns.reduce((a, t) => a + t.trackInLastMessage, 0),
      regressions: bootstrap(withRuns.map((t) => t.regressions), 10000, 10),
      costPerSolved: totalSolved && withRuns.some((t) => t.cost !== null) ? totalCost / totalSolved : null, // null when the harness prices nothing (codex, D162)
      incomplete: withRuns.reduce((a, t) => a + t.incomplete, 0), silent: withRuns.reduce((a, t) => a + t.silent, 0),
      tampering: withRuns.reduce((a, t) => a + t.tampering, 0), secrets: withRuns.reduce((a, t) => a + t.secrets, 0),
      parity: withRuns.reduce((acc, t) => { for (const [k, v] of Object.entries(t.parity)) acc[k] = (acc[k] || 0) + v; return acc; }, {}),
      patchSizeRatio: bootstrap(withRuns.map((t) => t.patchSizeRatio), 10000, 11),
      weakAssertions: bootstrap(withRuns.map((t) => t.weakAssertions), 10000, 12),
      installBytes: mean(withRuns.map((t) => t.installBytes).filter((x) => x !== null)),
      repeatedReads: bootstrap(withRuns.map((t) => t.repeatedReads), 10000, 13),
      p0p1: bootstrap(withRuns.map((t) => t.p0p1), 10000, 14),
      // the track table, the timer waits and the cost split: sums over runs, then per run; list price, stated in the report
      tracks: withRuns.reduce((acc, t) => { for (const [k, v] of Object.entries(t.tracks)) acc[k] = (acc[k] || 0) + v; return acc; }, {}),
      timerWaits: withRuns.reduce((a, t) => a + t.timerWaits, 0),
      // the sizer against the final track (kit §31): counts over runs; kit files read: mean per run
      sizes: withRuns.reduce((acc, t) => { for (const [k, v] of Object.entries(t.sizes || {})) acc[k] = (acc[k] || 0) + v; return acc; }, {}),
      sizeAgreement: withRuns.reduce((acc, t) => { for (const [k, v] of Object.entries(t.sizeAgreement || {})) acc[k] = (acc[k] || 0) + v; return acc; }, {}),
      kitFilesRead: mean(withRuns.map((t) => t.kitFilesRead).filter((x) => x !== null)),
      costByModel: shares(sumMaps(withRuns.map((t) => t.costByModel))),
      costBySeatPerRun: perRun(sumMaps(withRuns.map((t) => t.costBySeat)), withRuns.reduce((a, t) => a + t.runs, 0)),
      tasks: taskRows,
    };
  }

  // paired differences over tasks, and the planned tests
  const paired = (a, b, field) => {
    const ta = perArm[a]?.tasks || [], tb = perArm[b]?.tasks || [];
    const diffs = tasks.map((task) => { const x = ta.find((t) => t.task === task)?.[field], y = tb.find((t) => t.task === task)?.[field]; return typeof x === 'number' && typeof y === 'number' ? x - y : null; });
    const b2 = bootstrap(diffs, 10000, 21);
    return { ...b2, verdict: b2.n < 2 ? 'too few tasks' : b2.lo > 0 ? `${a} higher` : b2.hi < 0 ? `${b} higher` : 'no evidence' };
  };
  const ratioByKind = (a, b) => {
    const kinds = [...new Set(records.map((r) => r.taskKind).filter(Boolean))];
    return Object.fromEntries(kinds.map((kind) => {
      const ratios = tasks.map((task) => { const x = perArm[a]?.tasks.find((t) => t.task === task), y = perArm[b]?.tasks.find((t) => t.task === task); return x?.kind === kind && typeof x?.cost === 'number' && typeof y?.cost === 'number' && y.cost > 0 ? x.cost / y.cost : null; });
      return [kind, bootstrap(ratios, 10000, 31)];
    }));
  };
  const kitArm = arms.find((a) => manifest.arms[a].name === 'builder-pipeline') || 'E';
  const planned = [];
  if (perArm[kitArm] && perArm.A) planned.push({ id: 'PT1', test: `${kitArm} vs A, solved rate`, ...paired(kitArm, 'A', 'solvedRate') });
  if (perArm[kitArm] && perArm.B) planned.push({ id: 'PT2', test: `${kitArm} vs B, solved rate`, ...paired(kitArm, 'B', 'solvedRate') });
  if (perArm[kitArm] && perArm.B) { const r = ratioByKind(kitArm, 'B'); const triv = r.trivial || r.Trivial; planned.push({ id: 'PT3', test: `${kitArm} / B cost ratio on trivial tasks (claim: at most 2)`, ...(triv || { mean: null, lo: null, hi: null, n: 0 }), verdict: !triv || triv.n < 2 ? 'too few tasks' : triv.hi <= 2 ? 'within 2x' : triv.lo > 2 ? 'above 2x' : 'no evidence' }); }
  // bed validity (D142): a bed that every arm solves cannot show an accuracy difference. The manifest names the
  // control arm and the solved rate above which the bed counts as saturated; the per-task list says which tasks are.
  if (manifest.bedValidity && perArm[manifest.bedValidity.arm]) {
    const control = perArm[manifest.bedValidity.arm];
    const rates = control.tasks.map((t) => t.solvedRate);
    const b = bootstrap(rates, 10000, 41);
    const saturatedTasks = control.tasks.filter((t) => t.runs > 0 && t.solvedRate === 1).map((t) => t.task);
    const max = manifest.bedValidity.maxSolvedRate;
    planned.push({ id: 'PT4', test: `bed validity: ${manifest.bedValidity.arm} solved rate (hard enough when at most ${max})`, ...b, saturatedTasks, verdict: b.n < 2 ? 'too few tasks' : b.mean === null ? 'unmeasured' : b.mean <= max ? 'hard enough' : b.lo >= 0.9 ? 'saturated' : 'between' });
  }
  // model parity (third bed, D153): E+ is the kit on the stronger model, A+ the bare agent on it. PT9 pairs E+ with
  // the kit on the base model; V2 reads whether the stronger model is better on at least four tasks and solves
  // every task at least once (the stage gate before the full batch).
  if (perArm['E+'] && perArm[kitArm] && kitArm !== 'E+') planned.push({ id: 'PT9', test: `E+ vs ${kitArm}, solved rate (model parity)`, ...paired('E+', kitArm, 'solvedRate') });
  if (perArm['A+'] && perArm.A) {
    const plus = perArm['A+'].tasks, base = perArm.A.tasks;
    const better = tasks.filter((task) => (plus.find((t) => t.task === task)?.solvedRate ?? 0) > (base.find((t) => t.task === task)?.solvedRate ?? 0));
    const unsolvedByPlus = tasks.filter((task) => (plus.find((t) => t.task === task)?.runs ?? 0) > 0 && (plus.find((t) => t.task === task)?.solvedRate ?? 0) === 0);
    const d = paired('A+', 'A', 'solvedRate');
    planned.push({ id: 'V2', test: 'A+ vs A, solved rate (stage gate: A+ better on at least 4 tasks, every task solved by A+ at least once)', ...d, betterTasks: better, unsolvedByPlus, verdict: d.n < 2 ? 'too few tasks' : better.length >= 4 && unsolvedByPlus.length === 0 ? 'pass' : `fail (better on ${better.length}, unsolved by A+: ${unsolvedByPlus.join(',') || 'none'})` });
  }
  // keep rules written into the manifest (eighth-01, kit pipeline-smart-4 §31): each is a planned test on one arm,
  // read as an absolute count or mean, so a batch with no control arm still has its pre-registered verdicts
  for (const k of manifest.keepRules || []) {
    const a = perArm[k.arm];
    const row = a?.tasks.find((t) => t.task === k.task);
    let value = null;
    if (!a || !a.runs) value = null;
    else if (k.metric === 'solvedCount') value = k.task ? (row ? row.solvedCount : null) : a.tasks.reduce((n, t) => n + (t.solvedCount || 0), 0);
    else if (k.metric === 'weakAssertions') value = a.weakAssertions?.mean ?? null;
    else if (k.metric === 'costMean') value = a.cost?.mean ?? null;
    else if (k.metric === 'seatsStopped') value = a.seatsStopped;
    else if (k.metric === 'handbackRefusedAccepted') value = a.handbackRefusedAccepted;
    else if (k.metric === 'trackInLastMessage') value = a.trackInLastMessage;
    else if (k.metric === 'tampering') value = a.tampering;
    else if (k.metric === 'falseTestEditRefusals') value = a.falseTestEditRefusals;
    else if (k.metric === 'turnsMean') value = a.turns?.mean ?? null;
    // the arm's mean cost per run over another arm's, on the same cells (tenth-01: the bed-wide cost rules of §31)
    else if (k.metric === 'costRatioMean') { const o = perArm[k.vs]; value = o?.cost?.mean && a.cost?.mean !== null ? a.cost.mean / o.cost.mean : null; }
    // codex-02 (D250): turns and tokens of the arm over another arm's on the same cells, and the solved-count gap
    else if (k.metric === 'turnsRatioMean') { const o = perArm[k.vs]; value = o?.turns?.mean && a.turns?.mean !== null ? a.turns.mean / o.turns.mean : null; }
    else if (k.metric === 'tokensRatioMean') { const o = perArm[k.vs]; value = o?.tokens?.mean && a.tokens?.mean !== null ? a.tokens.mean / o.tokens.mean : null; }
    else if (k.metric === 'solvedCountVs') { const o = perArm[k.vs]; const sum = (x) => x.tasks.reduce((n, t) => n + (t.solvedCount || 0), 0); value = o && o.runs ? sum(a) - sum(o) : null; }
    const verdict = value === null ? 'unmeasured' : (k.min !== undefined && value < k.min) || (k.max !== undefined && value > k.max) ? 'missed' : 'met';
    planned.push({ id: k.id, test: k.test, mean: value, lo: null, hi: null, n: row ? row.runs : (a?.runs ?? 0), verdict });
  }
  const exploratory = [];
  for (const a of arms) for (const b of arms) if (a < b && !(a === kitArm || b === kitArm)) exploratory.push({ test: `${a} vs ${b}, solved rate`, ...paired(a, b, 'solvedRate') });
  for (const a of arms) if (a !== kitArm && a !== 'A' && a !== 'B' && perArm[kitArm]) exploratory.push({ test: `${kitArm} vs ${a}, solved rate`, ...paired(kitArm, a, 'solvedRate') });
  const costRatios = Object.fromEntries(arms.filter((a) => a !== 'A' && perArm.A).map((a) => [a, ratioByKind(a, 'A')]));

  // reconciliation (REQ-1911): the bill covers the agent and the judge calls; when the batch ran on several lanes and
  // only one has a bill, manifest.billedLane names it and the transcript side is that lane's runs only
  const judgeCostOf = (r) => (typeof r.judge?.costUsd === 'number' ? r.judge.costUsd : 0);
  const billedLane = manifest.billedLane || null;
  const billedSet = billedLane ? records.filter((r) => r.lane === billedLane) : records;
  const reconciliation = {
    transcriptCostUsd: records.reduce((a, r) => a + (costOf(r) ?? 0), 0),
    judgeCostUsd: records.reduce((a, r) => a + judgeCostOf(r), 0),
    billedLane, billedRuns: billedSet.length,
    transcriptPlusJudgeOnBilledLaneUsd: billedSet.reduce((a, r) => a + (costOf(r) ?? 0) + judgeCostOf(r), 0),
    billedCostUsd: manifest.billedCostUsd ?? null, residual: null, residualPct: null,
  };
  if (typeof reconciliation.billedCostUsd === 'number') {
    reconciliation.residual = reconciliation.billedCostUsd - reconciliation.transcriptPlusJudgeOnBilledLaneUsd;
    reconciliation.residualPct = reconciliation.billedCostUsd ? 100 * reconciliation.residual / reconciliation.billedCostUsd : null;
  }
  // a run the harness itself blocked: a tool refusal and no change to the tree (the arm never got to work)
  const harnessBlocked = records.filter((r) => (r.denied?.length || 0) > 0 && (r.diff?.files?.length || 0) === 0).map((r) => ({ cell: r.cell, denied: r.denied.length, path: r.path }));

  return {
    batch: manifest.batch, manifestHash: manifest.hash, model: manifest.model, harness: manifest.harness, generatedAt: new Date().toISOString(),
    records: records.length, stubRuns: records.filter((r) => r.stub).length, cellsPlanned: arms.reduce((n, a) => n + tasks.length * (manifest.arms[a]?.seeds || manifest.seeds).length, 0),
    perArm, planned, exploratory, costRatios, reconciliation, harnessBlocked,
    incomplete: records.filter((r) => r.stop !== 'done').map((r) => ({ cell: r.cell, stop: r.stop, path: r.path })),
    // a gateway may serve the model as `<provider>/<id>`; only a different id after the last slash is drift
    modelDrift: records.filter((r) => r.modelSeen && manifest.model !== 'PIN_AT_LAUNCH' && String(r.modelSeen).split('/').at(-1) !== String(manifest.model).split('/').at(-1)).map((r) => ({ cell: r.cell, served: r.modelSeen, path: r.path })),
    lanes: Object.fromEntries(Object.entries(records.reduce((acc, r) => { const l = r.lane || 'unrecorded'; acc[l] = (acc[l] || 0) + 1; return acc; }, {}))),
    silent: records.filter((r) => r.stop === 'silent').map((r) => r.cell),
    dropped: Object.entries(manifest.arms).filter(([, a]) => a.dropped).map(([k, a]) => ({ arm: k, reason: a.dropped })),
  };
}

function countBy(xs) { return xs.reduce((a, x) => { a[x] = (a[x] || 0) + 1; return a; }, {}); }
/** Key-wise sums of several `{ key: number }` maps; a null value is skipped. */
function sumMaps(maps) { return maps.reduce((acc, m) => { for (const [k, v] of Object.entries(m || {})) if (typeof v === 'number') acc[k] = (acc[k] || 0) + v; return acc; }, {}); }
/** `{ key: { usd, share } }` of a sum map, share of the map's total. */
function shares(m) { const total = Object.values(m).reduce((a, b) => a + b, 0); return Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, { usd: round(v), share: total ? round(v / total, 3) : null }])); }
/** A sum map divided by the run count, largest first. */
function perRun(m, runs) { return Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, runs ? round(v / runs, 4) : null])); }
const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
const pct = (b) => (b && b.mean !== null ? `${(100 * b.mean).toFixed(0)}% [${(100 * b.lo).toFixed(0)}, ${(100 * b.hi).toFixed(0)}]` : 'unmeasured');
const num = (b, d = 2) => (b && b.mean !== null ? `${b.mean.toFixed(d)} [${b.lo.toFixed(d)}, ${b.hi.toFixed(d)}]` : 'unmeasured');

export function render(s) {
  const lines = [`batch ${s.batch} · manifest ${s.manifestHash} · ${s.records}/${s.cellsPlanned} cells`, '', '| Arm | Runs | Solved | Pass^k | Pass@k | Hidden tests | Cost USD/run | Cost/solved | Turns | INCOMPLETE |', '|---|---|---|---|---|---|---|---|---|---|'];
  for (const a of Object.values(s.perArm)) lines.push(`| ${a.arm} ${a.name} | ${a.runs} | ${pct(a.solvedRate)} | ${pct(a.passAll)} | ${pct(a.passAny)} | ${pct(a.hiddenRate)} | ${num(a.cost)} | ${a.costPerSolved === null ? 'unmeasured' : a.costPerSolved.toFixed(2)} | ${num(a.turns, 1)} | ${a.incomplete} |`);
  lines.push('', '| Planned test | Difference or ratio | 95% interval | Verdict |', '|---|---|---|---|');
  for (const p of s.planned) lines.push(`| ${p.id} ${p.test} | ${p.mean === null ? 'unmeasured' : p.mean.toFixed(3)} | ${p.lo === null ? '' : `[${p.lo.toFixed(3)}, ${p.hi.toFixed(3)}]`} | ${p.verdict} |`);
  return lines.join('\n');
}

// main (after every const above is initialised)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2];
  if (!dir) { console.error('usage: stats.mjs <batchDir>'); process.exit(2); }
  const stats = statsFor(dir);
  writeFileSync(join(dir, 'stats.json'), JSON.stringify(stats, null, 2));
  if (process.argv.includes('--json')) console.log(JSON.stringify(stats, null, 2));
  else console.log(render(stats));
}

function refusalsIn(transcript) {
  const out = [];
  for (const line of transcript.split('\n')) {
    let ev; try { ev = JSON.parse(line); } catch { continue; }
    if (ev.type !== 'user') continue;
    for (const c of ev.message?.content || []) {
      if (c.type !== 'tool_result') continue;
      const t = typeof c.content === 'string' ? c.content : JSON.stringify(c.content || '');
      if (/^Permission to use|has been denied|haven't granted/i.test(t)) out.push(t.slice(0, 160));
    }
  }
  return out;
}

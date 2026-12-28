#!/usr/bin/env node
/**
 * node harness/report.mjs <batchDir> [--library <dir>] [--html-only]
 * Writes, from the records alone (REQ-1934): runs/<cell>/run-report.md, arms/<arm>.md, tasks/<task>.md,
 * comparison.md, comparison.html, gaps.md and refreshes <library>/README.md. Every number names its source file.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { statsFor, loadRecords } from './stats.mjs';
import { deviationsFor } from './lib/deviations.mjs';

// A link in a report is a relative path or an http(s) URL; the pre-registration rows reach the HTML page, so any other scheme renders as text.
// eslint-disable-next-line no-control-regex -- browsers strip control characters before they read a scheme, so none may appear
const SAFE_HREF = /^(?:https?:\/\/[^\s"\x00-\x1f\x7f]+|(?![a-z][a-z0-9+.-]*:)[^\s"\x00-\x1f\x7f]+)$/i;
const dir = resolve(process.argv[2]);
if (!dir) { console.error('usage: report.mjs <batchDir> [--library <dir>]'); process.exit(2); }
const li = process.argv.indexOf('--library');
const library = li >= 0 ? resolve(process.argv[li + 1]) : dirname(dir);
const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
const stats = statsFor(dir);
writeFileSync(join(dir, 'stats.json'), JSON.stringify(stats, null, 2));
// --html-only: render comparison.html from the comparison.md on disk (after a hand-written section was added) and stop
if (process.argv.includes('--html-only')) { writeFileSync(join(dir, 'comparison.html'), html(readFileSync(join(dir, 'comparison.md'), 'utf8'))); console.log('report: comparison.html rendered from comparison.md'); process.exit(0); }
const records = loadRecords(dir);
const tasks = Object.fromEntries(manifest.tasks.map((t) => [t, readTask(t)]));
const src = (p) => `[${p}](${p})`;
const pct = (b) => (b && b.mean !== null ? `${(100 * b.mean).toFixed(0)}% [${(100 * b.lo).toFixed(0)}, ${(100 * b.hi).toFixed(0)}]` : 'unmeasured');
const num = (b, d = 2) => (b && b.mean !== null ? `${b.mean.toFixed(d)} [${b.lo.toFixed(d)}, ${b.hi.toFixed(d)}]` : 'unmeasured');
const usd = (x) => (typeof x === 'number' ? `$${x.toFixed(2)}` : 'unmeasured');
const mins = (ms) => (typeof ms === 'number' ? `${(ms / 60000).toFixed(1)} min` : 'unmeasured');
const TRACK_COLUMNS = ['SOLO', 'SMALL', 'MEDIUM', 'FIX', 'ADDITIVE', 'FULL', 'none'];
const costMap = (m) => { const e = Object.entries(m || {}).filter(([, v]) => typeof v === 'number'); return e.length ? e.map(([k, v]) => `${k} ${v.toFixed(2)}`).join(' · ') : 'unmeasured'; };
const shareMap = (m) => { const e = Object.entries(m || {}); return e.length ? e.map(([k, v]) => `${k} ${usd(v.usd)}${v.share === null ? '' : ` (${(100 * v.share).toFixed(0)}%)`}`).join(' · ') : 'unmeasured'; };
const trackMap = (m) => { const e = Object.entries(m || {}); return e.length ? e.map(([k, v]) => `${k} ${v}`).join(' · ') : 'unmeasured'; };

for (const d of ['arms', 'tasks']) mkdirSync(join(dir, d), { recursive: true });
for (const r of records) writeFileSync(join(dir, r.path, 'run-report.md'), runReport(r));
for (const a of Object.values(stats.perArm)) writeFileSync(join(dir, 'arms', `${a.arm}.md`), armReport(a));
for (const t of manifest.tasks) writeFileSync(join(dir, 'tasks', `${t}.md`), taskReport(t));
const cmp = comparison(); // rendered once, so the Markdown and the HTML page carry the same rows
writeFileSync(join(dir, 'comparison.md'), cmp);
writeFileSync(join(dir, 'comparison.html'), html(cmp));
if (!existsSync(join(dir, 'gaps.md'))) writeFileSync(join(dir, 'gaps.md'), gaps());
writeFileSync(join(library, 'README.md'), index(library));
console.log(`report: ${records.length} runs, ${Object.keys(stats.perArm).length} arms → ${dir}`);

function readTask(t) {
  const d = join(dirname(dirname(fileURLToPath(import.meta.url))), 'tasks', t);
  const alt = join(dir, 'tasks-src', t);
  const base = existsSync(d) ? d : alt;
  const prompt = existsSync(join(base, 'prompt.md')) ? readFileSync(join(base, 'prompt.md'), 'utf8') : '(prompt not found)';
  const scope = existsSync(join(base, 'scope.json')) ? JSON.parse(readFileSync(join(base, 'scope.json'), 'utf8')) : {};
  return { prompt, scope };
}

function runReport(r) {
  const g = r.grade || {}, j = r.judge?.scores;
  const L = [`# Run ${r.cell}`, '', `Arm ${r.arm} (${manifest.arms[r.arm]?.name}) · task ${r.task} (${r.taskKind || tasks[r.task]?.scope.kind || ''}) · seed ${r.seed} · manifest ${r.manifestHash}`, '', `Sources: ${src('record.json')}, ${src('grader.json')}, ${src('judge.json')}, ${src('diff.patch')}, ${src('transcript.jsonl')}, ${src('install.log')}`, '',
    '## Result', '', '| Metric | Value | Source |', '|---|---|---|',
    `| Solved | ${g.solved ?? 'unmeasured'} | grader.json solved |`,
    `| Hidden tests | ${g.hidden ? `${g.hidden.passed}/${g.hidden.total}` : 'unmeasured'} | grader.json hidden |`,
    `| Regressions | ${g.regressions ? g.regressions.length : 'unmeasured'} | grader.json regressions |`,
    `| Visible suite | ${g.visible ? `${g.visible.passed}/${g.visible.total}` : 'unmeasured'} | grader.json visible |`,
    `| Typecheck | ${g.typecheck ?? 'unmeasured'} | grader.json typecheck |`,
    `| Stop reason | ${r.stop} | record.json stop |`,
    `| Served model / lane | ${r.modelSeen ?? 'unrecorded'} / ${r.lane ?? 'unrecorded'} | record.json modelSeen, lane.json |`,
    `| Turns | ${r.turns ?? 'unmeasured'} | record.json turns |`,
    `| Wall time (agent) | ${mins(r.agentMs)} | record.json agentMs |`,
    `| Tokens in / out / cache read / cache write | ${r.tokens ? `${r.tokens.input} / ${r.tokens.output} / ${r.tokens.cacheRead} / ${r.tokens.cacheWrite}` : 'unmeasured'} | record.json tokens |`,
    `| Cost | ${usd(r.costUsd)} | record.json costUsd (harness transcript) |`,
    `| Diff | +${r.diff?.added ?? '?'} −${r.diff?.deleted ?? '?'} in ${r.diff?.files?.length ?? '?'} files | record.json diff |`,
    `| Scope | ${g.scope?.parity ?? 'unmeasured'}; extra files: ${g.scope?.extraFiles?.join(', ') || 'none'}; forbidden touched: ${g.scope?.forbiddenTouched?.join(', ') || 'none'}; patch size ratio ${g.scope?.patchSizeRatio ?? 'unmeasured'} | grader.json scope |`,
    `| Visible test tampering | ${g.tampering?.length ? g.tampering.join('; ') : 'none'} | grader.json tampering |`,
    `| Visible tests edited (allowed by the task) | ${g.visibleTestsEdited?.length ? g.visibleTestsEdited.map((e) => `${e.file} (${e.testsBefore} to ${e.testsAfter} tests)`).join("; ") : "none"} | grader.json visibleTestsEdited |`,
    `| Tests added | ${g.addedTests?.length ?? 0}; weak assertions ${g.weakAssertions?.length ?? 'unmeasured'}; flaky ${g.flakyAdded?.length ?? 'unmeasured'} | grader.json |`,
    `| New dependencies | ${g.newDependencies?.length ? g.newDependencies.join(', ') : g.newDependencies === null ? 'unmeasured' : 'none'} | grader.json newDependencies |`,
    `| Secret findings | ${g.hygiene?.secrets?.findings ?? 'unmeasured'} | grader.json hygiene.secrets |`,
    `| Artifact check exit | ${g.hygiene?.artifactExit ?? 'unmeasured'} | grader.json hygiene |`,
    `| Install: files, bytes, time | ${r.install ? `${r.install.files.length} files, ${r.install.instructionBytes} bytes, ${(r.install.ms / 1000).toFixed(0)} s` : 'unmeasured'} | record.json install |`,
    `| Repeated file reads | ${r.repeatedReads ?? 'unmeasured'} | record.json repeatedReads |`,
    `| Denied tool calls | ${r.denied?.length ?? 0} | record.json denied |`,
    `| Tool calls | ${r.toolCalls ?? 'unrecorded'} | record.json toolCalls |`,
    `| Track reported | ${r.trackLine ? r.trackLine.replace(/\|/g, '\\|') : r.track || 'none'} | transcript, last orchestrator message with a Track line |`,
    `| Timer waits (ScheduleWakeup, CronCreate, Monitor) | ${r.timerWaits ?? 'unmeasured'} | transcript tool_use |`,
    `| Cost by model (list price) | ${costMap(r.costByModel)} | record.json modelUsage |`,
    `| Cost by seat (list price) | ${costMap(Object.fromEntries(Object.entries(r.seats || {}).map(([k, v]) => [k, v.costUsd])))} | transcript, by parent_tool_use_id |`,
    `| Method artefact files changed | ${g.scope?.artefactFiles?.length ? g.scope.artefactFiles.join(', ') : 'none'} | grader.json scope.artefactFiles |`,
    `| Visible tests extended (additions only) | ${g.visibleTestsExtended?.length ? g.visibleTestsExtended.map((e) => e.file).join('; ') : 'none'} | grader.json visibleTestsExtended |`,
    `| Test helpers edited (D149) | ${g.helpersEdited?.length ? g.helpersEdited.map((e) => `${e.file} (+${e.addedLines}/-${e.removedLines})`).join('; ') : 'none'} | grader.json helpersEdited |`,
    `| Agent commits | ${r.agentCommits?.length ?? 0}${r.agentCommits?.length ? ': ' + r.agentCommits.map((c) => c.subject).join(' · ') : ''} | record.json agentCommits |`,
    '', '## Hidden tests by name', '', ...(g.hiddenByName || []).map((h) => `- ${h.ok ? 'pass' : 'FAIL'} ${h.name}`),
    '', '## Regressions', '', ...((g.regressions && g.regressions.length) ? g.regressions.map((x) => `- ${x}`) : ['none']),
    '', '## Judge (blind)', ''];
  if (j) {
    L.push(`Summary: ${j.summary || ''}`, '', `Audit trail: ${j.auditTrail ?? 'unmeasured'} · spec drift: ${j.specDrift ? JSON.stringify(j.specDrift) : 'no spec in the change'}`, '', '| Severity | Finding | Lines | Why |', '|---|---|---|---|');
    for (const f of j.findings || []) L.push(`| ${f.severity} | ${f.title} | ${f.lines === 'unanchored' ? '**unanchored**' : '`' + String(f.lines).replace(/\|/g, '\\|').slice(0, 160) + '`'} | ${String(f.why || '').replace(/\|/g, '\\|')} |`);
    L.push('', 'Acceptance points:', '', ...(j.conformance || []).map((c) => `- ${c.met ? 'met' : 'NOT met'}: ${c.point} (${c.evidence})`), '', 'Questions a reviewer would ask:', '', ...(j.questions || []).map((q) => `- ${q}`));
  } else L.push(`not judged (${r.judge?.status || 'no judge.json'})`);
  if (g.unmeasurable?.length) L.push('', '## Unmeasurable', '', ...g.unmeasurable.map((u) => `- ${u}`));
  return L.join('\n') + '\n';
}

function armReport(a) {
  const L = [`# Arm ${a.arm}: ${a.name}`, '', `Version ${a.version} · ${a.runs} runs · manifest ${stats.manifestHash} · source ${src('../stats.json')} (perArm.${a.arm})`, '',
    '| Metric | Value (95% interval over tasks) |', '|---|---|',
    `| Solved rate | ${pct(a.solvedRate)} |`, `| Solved rate, complete runs only | ${pct(a.solvedRateComplete)} |`, `| Pass^k (every seed) | ${pct(a.passAll)} |`, `| Pass@k (any seed) | ${pct(a.passAny)} |`,
    `| Hidden test pass rate | ${pct(a.hiddenRate)} |`, `| Regressions per run | ${num(a.regressions)} |`, `| Cost per run | ${num(a.cost)} USD |`, `| Cost per solved task | ${a.costPerSolved === null ? 'unmeasured' : usd(a.costPerSolved)} |`,
    `| Tokens per run | ${num(a.tokens, 0)} |`, `| Turns | ${num(a.turns, 1)} |`, `| Tool calls per run | ${num(a.toolCalls, 1)} |`, `| Tool refusals (all runs) | ${a.denials ?? 'unmeasured'} |`, `| Wall time | ${a.wallMs.mean === null ? 'unmeasured' : mins(a.wallMs.mean)} |`,
    `| INCOMPLETE / silent | ${a.incomplete} / ${a.silent} |`, `| Visible test tampering (runs) | ${a.tampering} |`, `| Secret findings (runs) | ${a.secrets} |`,
    `| Scope parity (runs) | ${JSON.stringify(a.parity)} |`, `| Patch size ratio to reference | ${num(a.patchSizeRatio)} |`, `| Weak assertions per run | ${num(a.weakAssertions)} |`,
    `| Instruction bytes installed | ${a.installBytes ?? 'unmeasured'} |`, `| Repeated file reads per run | ${num(a.repeatedReads, 1)} |`, `| Judge P0+P1 per run | ${num(a.p0p1, 1)} |`,
    `| Tracks reported (runs) | ${trackMap(a.tracks)} |`, `| Timer waits (all runs) | ${a.timerWaits} |`,
    `| Cost by model (list price, share) | ${shareMap(a.costByModel)} |`, `| Cost by seat per run (list price) | ${costMap(a.costBySeatPerRun)} |`,
    '', '## Every task, every seed', '', '| Task | Kind | Seed | Solved | Hidden | Regr. | Stop | Cost | Run |', '|---|---|---|---|---|---|---|---|---|'];
  for (const t of a.tasks) for (const c of t.cells) L.push(`| ${t.task} | ${t.kind || ''} | ${c.seed} | ${c.solved} | ${c.hidden ?? ''} | ${c.regressions ?? ''} | ${c.stop} | ${usd(c.cost)} | [${c.cell}](../${c.path}/run-report.md) |`);
  const fails = a.tasks.flatMap((t) => t.cells.filter((c) => !c.solved));
  L.push('', '## Failure patterns', '', ...(fails.length ? fails.map((c) => `- ${c.cell}: stop ${c.stop}, hidden ${c.hidden}, regressions ${c.regressions} ([run](../${c.path}/run-report.md))`) : ['none']));
  return L.join('\n') + '\n';
}

function taskReport(t) {
  const rs = records.filter((r) => r.task === t);
  const L = [`# Task ${t}`, '', `Kind: ${tasks[t].scope.kind || ''} · module: ${tasks[t].scope.module || ''} · hidden tests: ${tasks[t].scope.hiddenCount ?? rs[0]?.grade?.hidden?.total ?? ''}`, '', '## Prompt', '', tasks[t].prompt.trim(), '', '## Every arm, every seed', '', '| Arm | Seed | Solved | Hidden | Regr. | Stop | Cost | Turns | Diff | Run |', '|---|---|---|---|---|---|---|---|---|---|'];
  for (const r of rs.sort((x, y) => x.arm.localeCompare(y.arm) || x.seed - y.seed)) L.push(`| ${r.arm} | ${r.seed} | ${r.grade?.solved ?? ''} | ${r.grade?.hidden ? `${r.grade.hidden.passed}/${r.grade.hidden.total}` : ''} | ${r.grade?.regressions?.length ?? ''} | ${r.stop} | ${usd(r.costUsd)} | ${r.turns ?? ''} | +${r.diff?.added ?? '?'} −${r.diff?.deleted ?? '?'} | [${r.cell}](../${r.path}/run-report.md) · [diff](../${r.path}/diff.patch) |`);
  const names = new Set(rs.flatMap((r) => (r.grade?.hiddenByName || []).map((h) => h.name)));
  if (names.size) {
    L.push('', '## Hidden tests by arm (pass count over seeds)', '', `| Test | ${Object.keys(stats.perArm).join(' | ')} |`, `|---|${Object.keys(stats.perArm).map(() => '---').join('|')}|`);
    for (const n of names) L.push(`| ${n} | ${Object.keys(stats.perArm).map((a) => { const cs = rs.filter((r) => r.arm === a); return cs.length ? `${cs.filter((r) => r.grade?.hiddenByName?.find((h) => h.name === n)?.ok).length}/${cs.length}` : ''; }).join(' | ')} |`);
  }
  return L.join('\n') + '\n';
}

function comparison() {
  const arms = Object.values(stats.perArm);
  const L = [`# Comparison: batch ${stats.batch}`, '', `Manifest ${stats.manifestHash} · harness ${manifest.harness.name} ${manifest.harness.version} · model ${manifest.model} · ${manifest.tasks.length} tasks · seeds ${manifest.seeds.join(', ')} · ${stats.records} of ${stats.cellsPlanned} cells recorded · generated ${stats.generatedAt}`, '', ...(stats.stubRuns ? [`> **Dry run.** ${stats.stubRuns} of ${stats.records} runs used the stub agent (no model). The numbers test the harness and the reports, not any arm. Do not quote them.`, ''] : []),
    `Every number below comes from ${src('stats.json')}, computed from the run records. Intervals are 95% bootstrap intervals over tasks (10,000 resamples). A paired interval that includes zero is reported as no evidence.`, '',
    '## Protocol deviations', '', ...deviationLines(), '',
    '## Planned tests', '', '| Id | Test | Difference or ratio | 95% interval | Verdict | n tasks |', '|---|---|---|---|---|---|'];
  for (const p of stats.planned) L.push(`| ${p.id} | ${p.test} | ${p.mean === null ? 'unmeasured' : p.mean.toFixed(3)} | ${p.lo === null ? '' : `[${p.lo.toFixed(3)}, ${p.hi.toFixed(3)}]`} | **${p.verdict}** | ${p.n} |`);
  if (!stats.planned.length) L.push('| | no planned test can run on these arms | | | | |');
  L.push('', '## Full metric table', '', `| Arm | Runs | Solved | Solved (complete only) | Pass^k | Pass@k | Hidden tests | Regr./run | Cost/run | Cost/solved | Tokens/run | Turns | Tool calls | Wall | INCOMPLETE | Silent | Tampering | Secrets | Parity | Patch ratio | Weak asserts | Install bytes | Repeated reads | P0+P1 |`, `|${'---|'.repeat(23)}`);
  for (const a of arms) L.push(`| ${a.arm} ${a.name} | ${a.runs} | ${pct(a.solvedRate)} | ${pct(a.solvedRateComplete)} | ${pct(a.passAll)} | ${pct(a.passAny)} | ${pct(a.hiddenRate)} | ${num(a.regressions)} | ${num(a.cost)} | ${a.costPerSolved === null ? 'unmeasured' : usd(a.costPerSolved)} | ${num(a.tokens, 0)} | ${num(a.turns, 1)} | ${num(a.toolCalls, 1)} | ${a.wallMs.mean === null ? 'unmeasured' : mins(a.wallMs.mean)} | ${a.incomplete} | ${a.silent} | ${a.tampering} | ${a.secrets} | ${JSON.stringify(a.parity)} | ${num(a.patchSizeRatio)} | ${num(a.weakAssertions)} | ${a.installBytes ?? 'unmeasured'} | ${num(a.repeatedReads, 1)} | ${num(a.p0p1, 1)} |`);
  L.push('', '## Tracks and timer waits', '', 'The track is read from the last orchestrator message that carries a `Track:` line. A timer wait is a `ScheduleWakeup`, `CronCreate` or `Monitor` call by the orchestrator; the kit\'s foreground rule (REQ-2004) forbids them.', '', `| Arm | ${TRACK_COLUMNS.join(' | ')} | Timer waits | Runs with a timer wait |`, `|---|${TRACK_COLUMNS.map(() => '---').join('|')}|---|---|`);
  for (const a of arms) L.push(`| ${a.arm} ${a.name} | ${TRACK_COLUMNS.map((t) => a.tracks[t] || 0).join(' | ')} | ${a.timerWaits} | ${records.filter((r) => r.arm === a.arm && (r.timerWaits || 0) > 0).length} |`);
  L.push('', '## Cost by model and by seat', '', 'List price from the token counts (`record.json` modelUsage; the seat split from the transcript by `parent_tool_use_id`). A seat is the dispatched subagent; `orchestrator` is the session itself. Shares are of the arm\'s total.', '', '| Arm | Cost by model (USD, share) | Cost by seat per run (USD) |', '|---|---|---|');
  for (const a of arms) L.push(`| ${a.arm} ${a.name} | ${shareMap(a.costByModel)} | ${costMap(a.costBySeatPerRun)} |`);
  L.push('', '## Cost ratio to arm A by task kind', '', `| Arm | ${Object.keys(stats.costRatios[Object.keys(stats.costRatios)[0]] || {}).join(' | ')} |`, `|---|${Object.keys(stats.costRatios[Object.keys(stats.costRatios)[0]] || {}).map(() => '---').join('|')}|`);
  for (const [a, byKind] of Object.entries(stats.costRatios)) L.push(`| ${a} | ${Object.values(byKind).map((b) => num(b)).join(' | ')} |`);
  L.push('', '## Tier 2 arms', '', ...(stats.dropped.length || arms.some((a) => /tier ?2/i.test(manifest.arms[a.arm]?.tier || '')) ? [] : ['none in this batch']));
  for (const d of stats.dropped) L.push(`- ${d.arm}: DROPPED, ${d.reason}`);
  for (const e of stats.exploratory) L.push(`- exploratory: ${e.test}: ${e.mean === null ? 'unmeasured' : e.mean.toFixed(3)} ${e.lo === null ? '' : `[${e.lo.toFixed(3)}, ${e.hi.toFixed(3)}]`} → ${e.verdict}`);
  L.push('', '## Model drift and lanes', '', ...(stats.modelDrift?.length ? stats.modelDrift.map((d) => `- ${d.cell}: served ${d.served} ([run](${d.path}/run-report.md))`) : ['no served model differs from the pinned id (a provider prefix such as `anthropic/` is not drift)']), '', `Runs per lane: ${Object.entries(stats.lanes || {}).map(([l, n]) => `${l} ${n}`).join(', ') || 'unrecorded'}. A lane is an account label; the model and the caps are the same on every lane.`);
  L.push('', '## INCOMPLETE runs', '', ...(stats.incomplete.length ? stats.incomplete.map((i) => `- ${i.cell}: ${i.stop} ([run](${i.path}/run-report.md))`) : ['none']));
  L.push('', '## DROPPED arms', '', ...(stats.dropped.length ? stats.dropped.map((d) => `- ${d.arm}: ${d.reason}`) : ['none']));
  const rc = stats.reconciliation;
  L.push('', '## Reconciliation', '', `Agent transcript cost ${usd(rc.transcriptCostUsd)} over all runs, judge calls ${usd(rc.judgeCostUsd)}. ` + (rc.billedCostUsd === null ? 'Billed amount not entered (set billedCostUsd, and billedLane when only one lane has a bill, in the manifest).' : `Billed ${usd(rc.billedCostUsd)}${rc.billedLane ? ` on lane ${rc.billedLane} (${rc.billedRuns} runs)` : ''} against ${usd(rc.transcriptPlusJudgeOnBilledLaneUsd)} of agent plus judge transcript cost on that lane: residual ${usd(rc.residual)} (${rc.residualPct.toFixed(1)}%; the plan's target is under 5%).`), ...(manifest.billedNote ? ['', `Bill note: ${manifest.billedNote}`] : []));
  L.push('', '## Runs blocked by the harness', '', ...(stats.harnessBlocked?.length ? [...stats.harnessBlocked.map((b) => `- ${b.cell}: ${b.denied} tool refusal(s) and no change to the tree ([run](${b.path}/run-report.md))`), '', 'These runs count as not solved in every number above (the pre-registered rule). They measure the harness settings, not the arm.'] : ['none']));
  L.push('', '## What this batch does not show', '', `- One model tier (${manifest.model}) and one harness (${manifest.harness.name} ${manifest.harness.version}). Another model or harness can change every number.`, `- One project of about ${manifest.testbed === 'ledger-xl' ? '25,000' : '3,000'} lines and ${manifest.tasks.length} tasks. A difference smaller than the intervals above is not shown.`, `- ${manifest.seeds.length} seeds per cell. Seed variance is a result, not noise removed.`, '- Team metrics (change failure rate, rework after review, deployment frequency, developer trust) need a team and weeks. They are out of scope (D124).', '- Judge scores are one model\'s opinion on a fixed rubric. They are secondary.', `- ${stats.incomplete.length} INCOMPLETE run(s) count as not solved in the primary rate.`);
  L.push('', '## Runs', '', ...records.map((r) => `- [${r.cell}](${r.path}/run-report.md) solved=${r.grade?.solved ?? '?'} stop=${r.stop} cost=${usd(r.costUsd)}`));
  return L.join('\n') + '\n';
}

function deviationLines() {
  // the batch id names a file under batches/, so it is a plain name or the pre-registration is unread
  const d = /^[A-Za-z0-9][A-Za-z0-9-]*$/.test(stats.batch) ? deviationsFor(join(dirname(dirname(fileURLToPath(import.meta.url))), 'batches', `${stats.batch}.prereg.md`)) : null;
  if (d === null) return [`No pre-registration found at \`batches/${stats.batch}.prereg.md\`; deviations unread.`];
  if (!d.length) return [`None recorded in \`batches/${stats.batch}.prereg.md\`.`];
  return [`Read from the decision rows of \`batches/${stats.batch}.prereg.md\` that record a deviation, a departure from an earlier rule, or a change made during the run.`, '', ...d.map((x) => `- **${x.id}.** ${x.text}`)];
}

function gaps() {
  const kit = Object.values(stats.perArm).find((a) => a.name === 'builder-pipeline');
  const L = [`# Gaps: batch ${stats.batch}`, '', 'Every cell where the kit arm did worse than arm B on a primary metric, or was INCOMPLETE. Each row needs a cause (from the transcript), a proposed change and the measurement that would test it. Causes are written by the gap reviewer after reading the run; the rows below are generated.', '', '| Cell | Observation | Cause | Proposed change | Measurement |', '|---|---|---|---|---|'];
  if (!kit) return L.concat(['| | no kit arm in this batch | | | |']).join('\n') + '\n';
  const b = stats.perArm.B;
  for (const t of kit.tasks) for (const c of t.cells) {
    const bt = b?.tasks.find((x) => x.task === t.task);
    const obs = [];
    if (c.stop !== 'done') obs.push(`INCOMPLETE (${c.stop})`);
    if (bt && typeof bt.solvedRate === 'number' && c.solved === 0 && bt.solvedRate > 0) obs.push(`not solved; B solved ${bt.cells.filter((x) => x.solved === 1).length} of ${bt.cells.length} seeds on this task`);
    if (bt && typeof c.cost === 'number' && typeof bt.cost === 'number' && c.cost > 2 * bt.cost) obs.push(`cost ${usd(c.cost)} vs B ${usd(bt.cost)}`);
    if (obs.length) L.push(`| [${c.cell}](${c.path}/run-report.md) | ${obs.join('; ')} | | | |`);
  }
  return L.join('\n') + '\n';
}

function index(lib) {
  const batches = readdirSync(lib, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(lib, d.name, 'manifest.json'))).map((d) => d.name).sort();
  const L = ['# Benchmark results', '', 'Every batch of the builder-pipeline benchmark, newest last. Reports are generated from the run records by harness/report.mjs. The plan is the project document "Benchmark evidence plan".', '', '| Batch | Manifest | Model | Cells recorded | Comparison | Gaps |', '|---|---|---|---|---|---|'];
  for (const b of batches) {
    const m = JSON.parse(readFileSync(join(lib, b, 'manifest.json'), 'utf8'));
    const s = existsSync(join(lib, b, 'stats.json')) ? JSON.parse(readFileSync(join(lib, b, 'stats.json'), 'utf8')) : null;
    L.push(`| ${b} | ${m.hash} | ${m.model} | ${s ? `${s.records}/${s.cellsPlanned}` : '0'} | [comparison.md](${b}/comparison.md) · [html](${b}/comparison.html)${existsSync(join(library, b, 'pilot-report.md')) ? ` · [pilot report](${b}/pilot-report.md)` : ''}${existsSync(join(library, b, 'report.md')) ? ` · [report](${b}/report.md)` : ''} | [gaps.md](${b}/gaps.md) |`);
  }
  return L.join('\n') + '\n';
}

export function html(md) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>').replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, text, href) => (SAFE_HREF.test(href) ? `<a href="${href.replace(/"/g, '&quot;')}">${text}</a>` : text));
  const out = []; let inTable = false, inList = false;
  for (const line of md.split('\n')) {
    if (/^\|/.test(line)) {
      if (/^\|\s*-{3,}/.test(line)) continue;
      if (!inTable) { out.push('<table>'); inTable = true; }
      out.push('<tr>' + line.split('|').slice(1, -1).map((c) => `<td>${inline(c.trim())}</td>`).join('') + '</tr>'); continue;
    } else if (inTable) { out.push('</table>'); inTable = false; }
    if (/^- /.test(line)) { if (!inList) { out.push('<ul>'); inList = true; } out.push(`<li>${inline(line.slice(2))}</li>`); continue; } else if (inList) { out.push('</ul>'); inList = false; }
    if (/^# /.test(line)) out.push(`<h1>${inline(line.slice(2))}</h1>`); else if (/^## /.test(line)) out.push(`<h2>${inline(line.slice(3))}</h2>`); else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  if (inTable) out.push('</table>'); if (inList) out.push('</ul>');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Comparison ${esc(stats.batch)}</title><style>body{font:15px/1.5 system-ui,sans-serif;max-width:1200px;margin:2rem auto;padding:0 1rem;color:#1a1a1a}table{border-collapse:collapse;margin:1rem 0;font-size:13px;display:block;overflow-x:auto}td{border:1px solid #ccc;padding:4px 8px;vertical-align:top}tr:first-child td{font-weight:600;background:#f3f3f3}code{background:#f3f3f3;padding:0 3px}</style></head><body>${out.join('\n')}</body></html>`;
}

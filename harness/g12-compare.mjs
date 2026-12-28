#!/usr/bin/env node
/**
 * node harness/g12-compare.mjs <beforeDir> <afterDir> [--out <file>]
 * Scores the pre-registered tests PT5 to PT8 of batch g12-after-E (batches/hard-01.prereg.md): arm E of the after
 * batch against arm E of the before batch (full-01) on the same cells, and against arm B of the before batch for PT7.
 * Reads runs/<cell>/record.json and grader.json from both folders. Writes <afterDir>/g12-compare.md unless --out.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bootstrap } from './stats.mjs';

const argv = process.argv.slice(2);
const [beforeDir, afterDir] = argv;
if (!beforeDir || !afterDir) { console.error('usage: g12-compare.mjs <beforeDir> <afterDir> [--out <file>]'); process.exit(2); }
const outFile = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : join(afterDir, 'g12-compare.md');
const G1 = ['T3', 'T5', 'T8', 'T9', 'T11', 'T14'];
const G2 = ['T1', 'T6', 'T7'];
const ALL = [...G2, ...G1];

function load(dir) {
  const runs = join(dir, 'runs');
  const out = [];
  for (const id of existsSync(runs) ? readdirSync(runs) : []) {
    const rf = join(runs, id, 'record.json'), gf = join(runs, id, 'grader.json');
    if (!existsSync(rf) || !existsSync(gf)) continue;
    const r = JSON.parse(readFileSync(rf, 'utf8')), g = JSON.parse(readFileSync(gf, 'utf8'));
    const text = r.resultText || '';
    const track = (text.match(/^\s*\**Track:?\**\s*:?\s*`?([A-Z]+)/m) || [])[1] || 'none';
    out.push({ id, arm: r.arm, task: r.task, seed: r.seed, cost: r.costUsd ?? null, turns: r.turns ?? null, wallMs: r.wallMs ?? null, solved: g.solved ? 1 : 0, tampering: (g.tampering || []).length, helpersEdited: (g.helpersEdited || []).length, track, solo: /\bSOLO\b/.test(text) });
  }
  return out;
}
const before = load(beforeDir), after = load(afterDir);
const sel = (rs, arm, tasks) => rs.filter((r) => r.arm === arm && tasks.includes(r.task));
const mean = (xs) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
const perTask = (rs, tasks, f) => tasks.map((t) => { const x = rs.filter((r) => r.task === t); return x.length ? f(x) : null; });
const fmt = (b, d = 2) => b.mean === null ? 'unmeasured' : `${b.mean.toFixed(d)} [${b.lo.toFixed(d)}, ${b.hi.toFixed(d)}] (n=${b.n} tasks)`;

const bE = sel(before, 'E', ALL), aE = sel(after, 'E', ALL), bB = sel(before, 'B', G2);
if (!aE.length) { console.error(`no arm E records in ${afterDir}`); process.exit(2); }
const L = [];
L.push(`# g12-after-E against full-01 (PT5 to PT8)`, '', `Before: ${beforeDir} (arm E, ${bE.length} runs; arm B on T1/T6/T7, ${bB.length} runs). After: ${afterDir} (arm E, ${aE.length} runs).`, '');

// PT5: G1 cost, after minus before, paired over the six tasks
const costB = perTask(sel(bE, 'E', G1), G1, (x) => mean(x.map((r) => r.cost)));
const costA = perTask(sel(aE, 'E', G1), G1, (x) => mean(x.map((r) => r.cost)));
const pt5 = bootstrap(G1.map((_, i) => costA[i] === null || costB[i] === null ? null : costA[i] - costB[i]), 10000, 51);
const v5 = pt5.mean === null ? 'unmeasured' : pt5.hi < 0 ? 'G1 lowers cost' : 'no evidence';
L.push(`## PT5: G1 cost per run (USD), after minus before, over T3 T5 T8 T9 T11 T14`, '', `Paired difference: ${fmt(pt5)}. Verdict: **${v5}**.`, '', '| Task | before | after | diff |', '|---|---|---|---|');
G1.forEach((t, i) => L.push(`| ${t} | ${costB[i]?.toFixed(2) ?? '-'} | ${costA[i]?.toFixed(2) ?? '-'} | ${costA[i] !== null && costB[i] !== null ? (costA[i] - costB[i]).toFixed(2) : '-'} |`));
L.push('');

// PT6: tracks on the G1 cells
const count = (rs) => rs.reduce((m, r) => ((m[r.track] = (m[r.track] || 0) + 1), m), {});
const tB = count(sel(bE, 'E', G1)), tA = count(sel(aE, 'E', G1));
L.push(`## PT6: track of the G1 runs (from the Track: line of the agent's final message)`, '', '| Track | before | after |', '|---|---|---|');
for (const k of [...new Set([...Object.keys(tB), ...Object.keys(tA)])].sort()) L.push(`| ${k} | ${tB[k] || 0} | ${tA[k] || 0} |`);
L.push('', `ADDITIVE runs: ${tB.ADDITIVE || 0} before, ${tA.ADDITIVE || 0} after (fewer is the expected direction).`, '');

// PT7: G2, after-E over before-B cost, per task
const bBc = perTask(bB, G2, (x) => mean(x.map((r) => r.cost)));
const aEc = perTask(sel(aE, 'E', G2), G2, (x) => mean(x.map((r) => r.cost)));
const bEc = perTask(sel(bE, 'E', G2), G2, (x) => mean(x.map((r) => r.cost)));
const pt7 = bootstrap(G2.map((_, i) => aEc[i] === null || !bBc[i] ? null : aEc[i] / bBc[i]), 10000, 52);
const pt7b = bootstrap(G2.map((_, i) => bEc[i] === null || !bBc[i] ? null : bEc[i] / bBc[i]), 10000, 52);
const v7 = pt7.mean === null ? 'unmeasured' : pt7.hi <= 2 ? 'within the 2x claim' : pt7.lo > 2 ? 'still above 2x' : 'no evidence';
L.push(`## PT7: G2, kit over plain cost ratio on T1 T6 T7 (re-test of PT3)`, '', `After-E over full-01 B: ${fmt(pt7)}. Verdict: **${v7}**.`, `For reference, full-01 E over B on the same tasks: ${fmt(pt7b)}.`, '', '| Task | B before | E before | E after | ratio after |', '|---|---|---|---|---|');
G2.forEach((t, i) => L.push(`| ${t} | ${bBc[i]?.toFixed(3) ?? '-'} | ${bEc[i]?.toFixed(3) ?? '-'} | ${aEc[i]?.toFixed(3) ?? '-'} | ${aEc[i] !== null && bBc[i] ? (aEc[i] / bBc[i]).toFixed(2) : '-'} |`));
const soloA = sel(aE, 'E', G2).filter((r) => r.solo).length;
L.push('', `SOLO mentioned in the final message of ${soloA} of ${sel(aE, 'E', G2).length} G2 runs after (${sel(aE, 'E', G2).filter((r) => r.track === 'SOLO').length} with Track: SOLO).`, '');

// PT8: solved rate, after minus before, over the nine tasks
const sB = perTask(bE, ALL, (x) => mean(x.map((r) => r.solved))), sA = perTask(aE, ALL, (x) => mean(x.map((r) => r.solved)));
const pt8 = bootstrap(ALL.map((_, i) => sA[i] === null || sB[i] === null ? null : sA[i] - sB[i]), 10000, 53);
const v8 = pt8.mean === null ? 'unmeasured' : pt8.hi < 0 ? 'the change costs accuracy' : 'no evidence of a loss (not proof of none)';
const tampB = bE.filter((r) => r.tampering).length, tampA = aE.filter((r) => r.tampering).length, helpA = aE.filter((r) => r.helpersEdited).length;
L.push(`## PT8: solved rate, after minus before, over the nine tasks`, '', `Paired difference: ${fmt(pt8, 3)}. Verdict: **${v8}**.`, '', `Solved: ${bE.filter((r) => r.solved).length}/${bE.length} before, ${aE.filter((r) => r.solved).length}/${aE.length} after. Tampering flags: ${tampB} before, ${tampA} after (helper edits recorded after D149: ${helpA}). A before run flagged only for a test-helper edit counts as unsolved here; regrade full-01 with the D149 grader for the like-for-like figure.`, '');

// secondary
const sec = (rs, f) => mean(rs.map(f).filter((v) => v !== null));
L.push(`## Secondary (arm E, all nine tasks)`, '', '| Measure | before | after |', '|---|---|---|', `| Cost per run (USD) | ${sec(bE, (r) => r.cost)?.toFixed(2)} | ${sec(aE, (r) => r.cost)?.toFixed(2)} |`, `| Turns | ${sec(bE, (r) => r.turns)?.toFixed(1)} | ${sec(aE, (r) => r.turns)?.toFixed(1)} |`, `| Wall minutes | ${(sec(bE, (r) => r.wallMs) / 60000).toFixed(1)} | ${(sec(aE, (r) => r.wallMs) / 60000).toFixed(1)} |`, '');
const text = L.join('\n');
writeFileSync(outFile, text);
console.log(text);

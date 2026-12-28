import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { run } from './sh.mjs';
import { usageLimit } from './worker.mjs';
import { loadTask } from './worker.mjs';

/** The blind judge: one model call with the task prompt, the diff (kit artefacts stripped) and the test results. No arm name. */
export async function judgeCell(record, grade, paths, m) {
  const dir = paths.work;
  const task = loadTask(paths.tasks, record.task);
  const rawDiff = existsSync(join(dir, 'diff.patch')) ? readFileSync(join(dir, 'diff.patch'), 'utf8') : '';
  const diff = stripArtefacts(rawDiff);
  const promptFile = join(paths.root, m.judge?.promptFile || 'harness/judge-prompt.md');
  const rubric = readFileSync(promptFile, 'utf8');
  const input = `${rubric}\n\n## Task prompt\n\n${task.prompt}\n\n## Test results\n\nHidden tests: ${grade.hidden?.passed}/${grade.hidden?.total} passed. Regressions: ${grade.regressions?.length ?? 'unmeasured'}. Typecheck: ${grade.typecheck}.\n\n## Diff (setup files removed)\n\n\`\`\`diff\n${diff.slice(0, 120000)}\n\`\`\`\n`;
  writeFileSync(join(dir, 'judge-input.md'), input);
  const leak = ['builder-pipeline', 'speckit', 'superpowers', 'CLAUDE.md', 'AGENTS.md', 'PIPELINE_PROFILE'].filter((s) => input.includes(s));
  const out = { status: 'skipped', leakCheck: leak };
  if (process.env.BENCH_AGENT_CMD || process.env.BENCH_NO_JUDGE) { out.status = 'skipped (stub run)'; return save(out, dir); }
  const env = {}; for (const k of Object.keys(process.env)) if (k.startsWith('CLAUDE')) env[k] = undefined;
  if (process.env.BENCH_CLAUDE_CONFIG_DIR) env.CLAUDE_CONFIG_DIR = process.env.BENCH_CLAUDE_CONFIG_DIR;
  const model = m.judge?.model && m.judge.model !== 'SAME_AS_RUN' ? m.judge.model : m.model;
  const r = await run(process.env.BENCH_CLAUDE_BIN || 'claude', ['-p', '--output-format', 'json', '--model', model, '--max-turns', '1', '--max-budget-usd', '0.5', '--permission-mode', 'dontAsk', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence', '--tools', ''], { input, timeoutMs: 300000, env, cwd: dir });
  try {
    const ev = JSON.parse(r.out);
    out.costUsd = ev.total_cost_usd ?? null;
    const text = ev.result || '';
    const json = text.match(/\{[\s\S]*\}/);
    out.scores = json ? JSON.parse(json[0]) : null;
    out.status = out.scores ? 'ok' : 'unparsed';
    out.raw = text.slice(0, 6000);
  } catch { out.status = 'error'; out.raw = (r.out + r.err).slice(0, 2000); }
  // a judge call refused by the usage window is not a judgement: leave no judge.json so the next launch repeats it
  if (out.status !== 'ok') {
    const w = usageLimit({ rejected: /"status"\s*:\s*"rejected"/.test(r.out), text: `${out.raw || ''}\n${r.err || ''}`, hadResult: out.status === 'ok' });
    if (w) return { status: 'window', window: w, leakCheck: leak };
  }
  return save(out, dir);
}

/** Kit, spec-kit and Superpowers artefacts never reach the judge (REQ-1909). */
export function stripArtefacts(diff) {
  const files = diff.split(/^diff --git /m);
  // D132 (after pilot-01): the kit's handoff, task board and decision ledger files reached the judge in 2 of 15 kit runs
  const drop = /^a\/(\.claude\/|\.specify\/|specs\/|\.pipeline\/|boards?\/|docs\/boards\/|handoffs\/|tasks\/|DECISIONS\.md|DEFERRED_TASKS\.md|PIPELINE_PROFILE|CLAUDE\.md|AGENTS\.md|builder\.(lock|choices)\.json|\.superpowers|openspec\/|_bmad|\.planning\/)/;
  return files.filter((f, i) => i === 0 || !drop.test(f)).map((f, i) => (i === 0 ? f : 'diff --git ' + f)).join('');
}

function save(out, dir) { writeFileSync(join(dir, 'judge.json'), JSON.stringify(out, null, 2)); return out; }

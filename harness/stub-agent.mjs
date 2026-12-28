#!/usr/bin/env node
// A stub agent for dry runs: applies the task's reference patch on odd seeds, does nothing on even seeds, so the
// harness sees both a solved and an unsolved run without a model.
import { existsSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const patch = join(root, 'tasks', process.env.BENCH_TASK, 'reference.patch');
const seed = Number(process.env.BENCH_SEED);
console.log(JSON.stringify({ type: 'system', subtype: 'init', model: 'stub', apiKeySource: 'none' }));
// BENCH_STUB_WINDOW=<cellId,...>: the first call for each listed cell is refused by a pretend usage window (the
// controller must drop it and run it again); a marker file next to the prompt remembers the refusal.
if ((process.env.BENCH_STUB_WINDOW || '').split(',').includes(process.env.BENCH_CELL)) {
  const marker = process.env.BENCH_PROMPT_FILE.replace(/prompt\.md$/, 'stub-window-done');
  if (!existsSync(marker)) {
    writeFileSync(marker, '');
    console.log(JSON.stringify({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected', resetsAt: Math.floor(Date.now() / 1000) + 5 } }));
    console.log(JSON.stringify({ type: 'result', subtype: 'error_during_execution', is_error: true, num_turns: 0, total_cost_usd: 0, result: "You've hit your usage limit. Resets at 6pm." }));
    process.exit(1);
  }
}
if (seed % 2 === 1 && existsSync(patch)) {
  const r = spawnSync('git', ['apply', patch], { encoding: 'utf8' });
  console.log(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Bash', input: { command: 'git apply reference.patch' } }] }, applied: r.status === 0, err: r.stderr }));
}
console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 0, output_tokens: 0 } }));

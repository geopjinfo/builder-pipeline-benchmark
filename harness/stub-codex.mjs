#!/usr/bin/env node
// A stub `codex exec --json` for dry runs of a codex batch (D162): BENCH_CODEX_BIN=harness/stub-codex.mjs. It answers
// `--version` like the CLI, reads the prompt from stdin, applies the task's reference patch on odd seeds and nothing
// on even seeds, and prints the event shapes the adapter parses. The cell comes from the run folder (<cell>/repo).
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
if (argv[0] === '--version') { console.log('codex-cli 0.0.0-stub'); process.exit(0); }
const cell = basename(dirname(process.cwd()));
const [, task, seedTag] = cell.split('-');
const seed = Number((seedTag || 's0').slice(1));
let prompt = '';
process.stdin.on('data', (d) => { prompt += d; });
process.stdin.on('end', () => {
  const emit = (o) => console.log(JSON.stringify(o));
  emit({ type: 'thread.started', thread_id: `stub-${cell}` });
  emit({ type: 'turn.started' });
  emit({ type: 'item.completed', item: { id: 'r1', type: 'reasoning', text: `stub read ${prompt.length} prompt bytes` } });
  const patch = join(root, 'tasks', task || '', 'reference.patch');
  if (seed % 2 === 1 && existsSync(patch)) {
    const r = spawnSync('git', ['apply', patch], { encoding: 'utf8' });
    emit({ type: 'item.completed', item: { id: 'c1', type: 'command_execution', command: 'git apply reference.patch', aggregated_output: r.stderr || '', exit_code: r.status, status: r.status === 0 ? 'completed' : 'failed' } });
  }
  emit({ type: 'item.completed', item: { id: 'm1', type: 'agent_message', text: 'stub done' } });
  emit({ type: 'turn.completed', usage: { input_tokens: 1200, cached_input_tokens: 1000, output_tokens: 50 } });
});

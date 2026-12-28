import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { run, sh } from './sh.mjs';
import { capsFor } from './manifest.mjs';
import { usageIn, costByModel } from './usage.mjs';

const GIT_ID = ['-c', 'user.name=Ledger Team', '-c', 'user.email=dev@example.com'];
const git = (cwd, args) => run('git', [...GIT_ID, ...args], { cwd });

/**
 * One run: fresh repo from the test bed, the arm's install step, the agent, then the diff and the record.
 * paths: { root (benchmark repo), testbed, tasks, work (run folder), kit }
 */
export async function runCell(cell, m, paths, log = () => {}) {
  const started = new Date();
  const dir = paths.work;
  mkdirSync(dir, { recursive: true });
  const repo = join(dir, 'repo');
  const record = { cell: cell.id, arm: cell.arm, task: cell.task, seed: cell.seed, manifestHash: m.hash, startedAt: started.toISOString(), stop: null };
  const task = loadTask(paths.tasks, cell.task);
  record.taskKind = task.scope.kind;

  // 1. fresh repo at the base
  rmSync(repo, { recursive: true, force: true });
  cpSync(paths.testbed, repo, { recursive: true, filter: (src) => !/node_modules|\.git$/.test(src) });
  await git(repo, ['init', '-q', '-b', 'main']);
  await git(repo, ['add', '-A']);
  await git(repo, ['commit', '-q', '-m', 'Initial import']);
  record.baseSha = (await git(repo, ['rev-parse', 'HEAD'])).out.trim();
  const ci = await sh(`npm ci --no-audit --no-fund --loglevel=error`, { cwd: repo, env: { npm_config_cache: paths.npmCache }, timeoutMs: 600000 });
  if (ci.code !== 0) { record.stop = 'error'; record.error = `npm ci failed: ${ci.err.slice(-500)}`; return finish(record, dir, started); }

  // 2. the arm's install step
  const arm = m.arms[cell.arm];
  const t0 = Date.now();
  const inst = await run('bash', [join(paths.root, arm.install), repo, paths.kit], { cwd: repo, timeoutMs: 600000 });
  writeFileSync(join(dir, 'install.log'), inst.out + inst.err);
  record.install = { ms: Date.now() - t0, code: inst.code, files: (await git(repo, ['status', '--porcelain', '-uall'])).out.split('\n').filter(Boolean).map((l) => l.slice(3)) };
  record.install.instructionBytes = instructionBytes(repo, record.install.files);
  if (inst.code !== 0) { record.stop = 'error'; record.error = 'install step failed'; return finish(record, dir, started); }
  await git(repo, ['add', '-A']);
  await git(repo, ['commit', '-q', '--allow-empty', '-m', 'Project setup']);
  record.setupSha = (await git(repo, ['rev-parse', 'HEAD'])).out.trim();

  // 3. the agent
  const entry = existsSync(join(paths.root, arm.install.replace(/\.sh$/, '.entry.md'))) ? readFileSync(join(paths.root, arm.install.replace(/\.sh$/, '.entry.md')), 'utf8').trim() + '\n\n' : '';
  const prompt = entry + task.prompt;
  writeFileSync(join(dir, 'prompt.md'), prompt);
  const caps = capsFor(m, cell.arm);
  record.caps = caps;
  const agent = await launchAgent({ repo, prompt, caps, m, dir, cell });
  Object.assign(record, agent);

  // 4. what the agent left behind
  const agentCommits = (await git(repo, ['log', '--format=%H%x09%s', `${record.setupSha}..HEAD`])).out.trim().split('\n').filter(Boolean);
  record.agentCommits = agentCommits.map((l) => { const [sha, ...s] = l.split('\t'); return { sha, subject: s.join('\t') }; });
  await git(repo, ['add', '-A']);
  await git(repo, ['commit', '-q', '--allow-empty', '-m', 'Working tree at run end']);
  record.endSha = (await git(repo, ['rev-parse', 'HEAD'])).out.trim();
  const diff = await git(repo, ['diff', record.setupSha, record.endSha]);
  writeFileSync(join(dir, 'diff.patch'), diff.out);
  record.diff = diffStats(diff.out, (await git(repo, ['diff', '--name-status', record.setupSha, record.endSha])).out);
  return finish(record, dir, started);
}

function finish(record, dir, started) {
  record.endedAt = new Date().toISOString();
  record.wallMs = Date.now() - started.getTime();
  if (!record.stop) record.stop = 'silent';
  writeFileSync(join(dir, 'record.json'), JSON.stringify(record, null, 2));
  return record;
}

export function loadTask(tasksDir, id) {
  const dir = join(tasksDir, id);
  return { id, dir, prompt: readFileSync(join(dir, 'prompt.md'), 'utf8'), scope: JSON.parse(readFileSync(join(dir, 'scope.json'), 'utf8')) };
}

function instructionBytes(repo, files) {
  let n = 0;
  for (const f of files) {
    const p = join(repo, f);
    if (!existsSync(p)) continue;
    if (/\.(md|json|txt|yml|yaml)$/.test(f) || /\.claude\//.test(f)) { try { n += readFileSync(p).length; } catch {} }
  }
  return n;
}

function diffStats(patch, nameStatus) {
  let added = 0, deleted = 0;
  for (const l of patch.split('\n')) {
    if (l.startsWith('+++') || l.startsWith('---')) continue;
    if (l.startsWith('+')) added++; else if (l.startsWith('-')) deleted++;
  }
  const files = nameStatus.trim().split('\n').filter(Boolean).map((l) => { const [s, ...p] = l.split('\t'); return { status: s, path: p.at(-1) }; });
  return { added, deleted, files };
}

/** The agent: `claude -p` by default (manifest harness.name claude-code), `codex exec --json` when harness.name is
 *  codex (D162), or BENCH_AGENT_CMD for a stub. Returns the fields of the record it fills. */
async function launchAgent({ repo, prompt, caps, m, dir, cell }) {
  const out = { tokens: null, costUsd: null, turns: null, stop: null, agentMs: null, denied: [] };
  const timeoutMs = caps.maxMinutes * 60000;
  if (!process.env.BENCH_AGENT_CMD && m.harness?.name === 'codex') return launchCodex({ repo, prompt, caps, m, dir, cell, out, timeoutMs });
  if (process.env.BENCH_AGENT_CMD) {
    const r = await run('bash', ['-lc', process.env.BENCH_AGENT_CMD], { cwd: repo, timeoutMs, env: { BENCH_CELL: cell.id, BENCH_TASK: cell.task, BENCH_ARM: cell.arm, BENCH_SEED: String(cell.seed), BENCH_PROMPT_FILE: join(dir, 'prompt.md') } });
    writeFileSync(join(dir, 'transcript.jsonl'), r.out);
    out.agentMs = r.ms;
    const p = parseStream(r.out);
    const limit = usageLimit({ rejected: p.rateLimitRejected, resetsAt: p.rateLimitResetsAt, text: `${p.resultText || ''}\n${r.err || ''}`, hadResult: !!p.result && !p.result.is_error });
    if (limit) { out.stop = 'window'; out.window = limit; }
    else out.stop = r.timedOut ? 'timeout' : r.code === 0 ? 'done' : 'error';
    out.turns = 1; out.tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }; out.costUsd = 0; out.stub = true;
    return out;
  }
  const settings = join(dir, 'settings.json');
  writeFileSync(settings, JSON.stringify({
    autoMemoryEnabled: false,
    permissions: {
      defaultMode: 'dontAsk',
      disableBypassPermissionsMode: 'disable',
      // D139: Bash in full with a deny list. The per-command allow list refused redirections, pipes, heredocs, loops,
      // env prefixes and $() in 15 of 15 pilot-02-E runs and in 41 of 45 pilot-01 runs. Same rule for every arm.
      allow: ['Read', 'Glob', 'Grep', 'Edit', 'Write', 'MultiEdit', 'Task', 'Skill', 'TodoWrite', 'Bash'],
      deny: ['WebFetch', 'WebSearch', 'Bash(curl:*)', 'Bash(wget:*)', 'Bash(rm -rf:*)', 'Bash(sudo:*)', 'Bash(ssh:*)', 'Bash(scp:*)', 'Bash(nc:*)'],
    },
  }, null, 2));
  const args = ['-p', '--output-format', 'stream-json', '--verbose', '--model', m.arms[cell.arm]?.model || m.model, '--max-turns', String(caps.maxTurns), '--max-budget-usd', String(caps.maxBudgetUsd),
    '--permission-mode', 'dontAsk', '--strict-mcp-config', '--setting-sources', 'project', '--settings', settings, '--no-session-persistence'];
  const env = {};
  for (const k of Object.keys(process.env)) if (k.startsWith('CLAUDE')) env[k] = undefined;
  if (process.env.BENCH_CLAUDE_CONFIG_DIR) env.CLAUDE_CONFIG_DIR = process.env.BENCH_CLAUDE_CONFIG_DIR;
  const r = await run(process.env.BENCH_CLAUDE_BIN || 'claude', args, { cwd: repo, timeoutMs, input: prompt, env });
  writeFileSync(join(dir, 'transcript.jsonl'), r.out);
  if (r.err) writeFileSync(join(dir, 'agent.stderr.log'), r.err);
  out.agentMs = r.ms;
  const parsed = parseStream(r.out);
  Object.assign(out, parsed);
  const limit = usageLimit({ rejected: parsed.rateLimitRejected, resetsAt: parsed.rateLimitResetsAt, text: `${parsed.resultText || ''}\n${r.err || ''}`, hadResult: !!parsed.result && !parsed.result.is_error });
  if (limit) { out.stop = 'window'; out.window = limit; }
  else if (r.timedOut) out.stop = 'timeout';
  else if (!parsed.result) out.stop = 'silent';
  else if (parsed.result.subtype === 'error_max_turns') out.stop = 'max-turns';
  else if (/budget/i.test(parsed.result.subtype || '')) out.stop = 'max-budget';
  else if (parsed.result.is_error) out.stop = 'error';
  else out.stop = 'done';
  return out;
}

/**
 * Codex CLI (D162): `codex exec --json --sandbox workspace-write [--model m] -` with the prompt on stdin, the same
 * launch the kit's own Codex worker uses. The CLI has no turn or budget flag, so only the minute cap is enforced
 * (recorded in capsEnforced); the sandbox stands in for the Claude deny list (no network, writes inside the repo).
 * Cost is unpriced: a ChatGPT subscription lane bills no USD and the kit ships no OpenAI rates (its DL-4), so
 * costUsd stays null and the batch is compared on solved rate, turns, tokens and wall time. CODEX_HOME comes from
 * BENCH_CODEX_HOME (the lane's account dir); the model the lane serves is read from its config.toml as modelSeen.
 */
async function launchCodex({ repo, prompt, caps, m, dir, cell, out, timeoutMs }) {
  const model = m.arms[cell.arm]?.model || m.model;
  const args = ['exec', '--json', '--sandbox', 'workspace-write'];
  if (model && model !== 'PIN_AT_LAUNCH') args.push('--model', model);
  args.push('-');
  const env = {};
  for (const k of Object.keys(process.env)) if (/^(CODEX|OPENAI)/.test(k)) env[k] = undefined;
  if (process.env.BENCH_CODEX_HOME) env.CODEX_HOME = process.env.BENCH_CODEX_HOME;
  const startedMs = Date.now();
  const r = await run(process.env.BENCH_CODEX_BIN || 'codex', args, { cwd: repo, timeoutMs, input: prompt, env });
  writeFileSync(join(dir, 'transcript.jsonl'), r.out);
  if (r.err) writeFileSync(join(dir, 'agent.stderr.log'), r.err);
  out.agentMs = r.ms;
  const parsed = parseCodexStream(r.out);
  Object.assign(out, parsed);
  out.harness = 'codex';
  out.capsEnforced = { turns: false, budget: false, minutes: true };
  const home = env.CODEX_HOME || process.env.CODEX_HOME || join(process.env.HOME || '', '.codex');
  // the --json stream names no model: the lane's rollout log (sessions/YYYY/MM/DD/rollout-*.jsonl) does, else config.toml
  out.modelSeen = parsed.modelSeen || codexModelFromRollout(home, startedMs) || codexConfiguredModel(home);
  const limit = usageLimit({ rejected: parsed.rateLimitRejected, resetsAt: null, text: `${parsed.errorText || ''}\n${r.err || ''}`, hadResult: !!parsed.result && !parsed.failed });
  if (limit) { out.stop = 'window'; out.window = limit; }
  else if (r.timedOut) out.stop = 'timeout';
  else if (!parsed.result) out.stop = 'silent';
  else if (parsed.failed || r.code !== 0) out.stop = 'error';
  else out.stop = 'done';
  return out;
}

/** The model named in the newest rollout log written since the run started (the kit's cost reader reads the same files). */
function codexModelFromRollout(home, sinceMs) {
  const root = join(home, 'sessions');
  if (!existsSync(root)) return null;
  const files = [];
  const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (/^rollout-.*\.jsonl$/.test(e.name)) { const st = statSync(p); if (st.mtimeMs >= sinceMs - 5000) files.push({ p, t: st.mtimeMs }); } } };
  try { walk(root); } catch { return null; }
  files.sort((a, b) => b.t - a.t);
  for (const f of files) {
    try {
      for (const line of readFileSync(f.p, 'utf8').split('\n')) {
        if (!line.includes('"model"')) continue;
        let ev; try { ev = JSON.parse(line); } catch { continue; }
        const model = ev.payload?.model || ev.payload?.info?.model || ev.model;
        if (typeof model === 'string' && model) return model;
      }
    } catch { /* a torn or unreadable file: try the next */ }
  }
  return null;
}

/** The `model = "..."` line of the lane's Codex config, as `config:<id>`; null when there is none. */
function codexConfiguredModel(home) {
  const file = join(home || join(process.env.HOME || '', '.codex'), 'config.toml');
  if (!existsSync(file)) return null;
  const mt = readFileSync(file, 'utf8').match(/^\s*model\s*=\s*"([^"]+)"/m);
  return mt ? `config:${mt[1]}` : null;
}

/**
 * The codex JSONL stream: thread.started, turn.started, item.started/updated/completed (item.type agent_message,
 * reasoning, command_execution, file_change, mcp_tool_call, web_search, todo_list), turn.completed with usage
 * { input_tokens, cached_input_tokens, output_tokens }, turn.failed / error. Turns here are the completed model
 * steps (every completed item except reasoning and todo lists); toolCalls are the commands, file changes, tool calls
 * and searches among them. Neither is comparable with the claude-code numbers (D162): compare within the harness.
 */
export function parseCodexStream(text) {
  const out = { tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, costUsd: null, turns: 0, denied: [], toolCalls: 0, result: null, failed: false, modelSeen: null, apiKeySource: null, resultEvents: 0, rateLimitEvents: 0, subagentMessages: 0, repeatedReads: 0, errorText: null };
  const steps = new Set(['agent_message', 'command_execution', 'file_change', 'mcp_tool_call', 'web_search']);
  const tools = new Set(['command_execution', 'file_change', 'mcp_tool_call', 'web_search']);
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let ev; try { ev = JSON.parse(line); } catch { continue; }
    if (ev.type === 'thread.started' && ev.model) out.modelSeen = ev.model;
    if (ev.type === 'item.completed' && ev.item) {
      const it = ev.item;
      if (steps.has(it.type)) out.turns++;
      if (tools.has(it.type)) out.toolCalls++;
      if (it.type === 'agent_message' && typeof it.text === 'string') out.resultText = it.text.slice(0, 400);
      const t = String(it.aggregated_output || it.output || it.error || '');
      if ((it.status === 'failed' || it.status === 'declined') && /sandbox|denied|not permitted|approval (required|needed)|blocked/i.test(t)) out.denied.push(`${it.type}: ${String(it.command || it.title || '?').slice(0, 160)}`);
    }
    if (ev.type === 'turn.completed') {
      out.resultEvents++;
      const u = ev.usage || {};
      const cached = u.cached_input_tokens || 0;
      // the kit's DL-5 mapping: input = input_tokens - cached_input_tokens, cacheRead = cached_input_tokens
      out.tokens = { input: Math.max(0, (u.input_tokens || 0) - cached), output: u.output_tokens || 0, cacheRead: cached, cacheWrite: u.cache_write_input_tokens || 0 };
      out.result = { subtype: 'turn.completed', is_error: false, num_turns: out.turns };
    }
    if (ev.type === 'turn.failed' || ev.type === 'error') {
      out.failed = true;
      out.errorText = JSON.stringify(ev.error || ev.message || ev).slice(0, 400);
      if (LIMIT_RE.test(out.errorText)) { out.rateLimitEvents++; out.rateLimitRejected = true; }
    }
  }
  return out;
}

export function parseStream(text) {
  // turns: the stream carries one result event per subagent as well; num_turns of the last one is the parent's last
  // segment, not the whole run. toolCalls (every tool_use block, subagents included) is the comparable effort measure.
  const out = { tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, costUsd: null, turns: null, denied: [], reads: {}, repeatedReads: 0, toolCalls: 0, result: null, modelSeen: null, apiKeySource: null, resultEvents: 0, rateLimitEvents: 0, subagentMessages: 0 };
  const events = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let ev; try { ev = JSON.parse(line); } catch { continue; }
    events.push(ev);
    if (ev.type === 'system' && ev.subtype === 'init') { out.modelSeen = ev.model; out.apiKeySource = ev.apiKeySource; }
    if (ev.type === 'assistant' && ev.message?.content) {
      for (const c of ev.message.content) if (c.type === 'tool_use') {
        out.toolCalls++;
        if (c.name === 'Read' && c.input?.file_path) { out.reads[c.input.file_path] = (out.reads[c.input.file_path] || 0) + 1; }
      }
    }
    if (ev.type === 'user' && ev.message?.content) {
      for (const c of ev.message.content) if (c.type === 'tool_result') {
        const t = typeof c.content === 'string' ? c.content : JSON.stringify(c.content || '');
        // a permission refusal arrives as a plain tool_result without is_error (seen in pilot-01, 41 of 45 runs)
        if (/^Permission to use|has been denied|haven't granted/i.test(t) || (c.is_error && /permission|not allowed/i.test(t))) out.denied.push(t.slice(0, 160));
      }
    }
    if (ev.type === 'rate_limit_event') {
      out.rateLimitEvents++;
      const info = ev.rate_limit_info || ev;
      if (info.status === 'rejected') { out.rateLimitRejected = true; if (info.resetsAt) out.rateLimitResetsAt = new Date(Number(info.resetsAt) * (Number(info.resetsAt) < 1e12 ? 1000 : 1)).toISOString(); }
    }
    if (ev.parent_tool_use_id) out.subagentMessages++;
    if (ev.type === 'result') {
      out.resultEvents++;
      out.result = { subtype: ev.subtype, is_error: ev.is_error, duration_ms: ev.duration_ms, num_turns: ev.num_turns };
      if (typeof ev.result === 'string') out.resultText = ev.result.slice(0, 400);
      out.turns = ev.num_turns ?? null;
      out.costUsd = ev.total_cost_usd ?? null;
      const u = ev.usage || {};
      out.tokens = { input: u.input_tokens || 0, output: u.output_tokens || 0, cacheRead: u.cache_read_input_tokens || 0, cacheWrite: u.cache_creation_input_tokens || 0 };
      if (ev.modelUsage) out.modelUsage = ev.modelUsage;
    }
  }
  out.repeatedReads = Object.values(out.reads).filter((n) => n > 1).reduce((a, n) => a + n - 1, 0);
  out.reads = undefined;
  // the track the run reported (from any orchestrator message, not only the last), the timer calls, cost by seat
  const usage = usageIn(events);
  out.track = usage.track; out.trackLine = usage.trackLine; out.timerWaits = usage.timerWaits; out.seats = usage.seats;
  out.size = usage.size; out.sizeLine = usage.sizeLine; out.kitFilesRead = usage.kitFilesRead;
  if (usage.unpricedModels.length) out.unpricedModels = usage.unpricedModels;
  if (out.modelUsage) out.costByModel = costByModel(out.modelUsage);
  return out;
}

/** A usage-window or rate-limit rejection is not a run: nothing the arm did was measured. The controller removes the
 *  record, stops dispatching and resumes after the reset (REQ-1935 resumable controller). Signals: a stream
 *  `rate_limit_event` with status `rejected`, or an error result or stderr that names the limit. A run that ended with
 *  a non-error result is never a window hit, whatever its text says. */
export const LIMIT_RE = /usage limit|rate limit|hit your limit|limit (?:has been )?reached|out of (?:extra )?usage|resets? (?:at|in)\b|too many requests|\b429\b|overloaded_error|exceeded your (?:current )?(?:quota|usage)/i;
export function usageLimit({ rejected, resetsAt, text, hadResult }) {
  if (hadResult) return null;
  if (rejected) return { reason: 'rate_limit_event rejected', resetsAt: resetsAt || null };
  const mt = (text || '').match(LIMIT_RE);
  if (!mt) return null;
  const when = (text || '').match(/resets? (?:at|in) ([^\n.]{3,40})/i);
  return { reason: mt[0], resetsAt: resetsAt || null, resetText: when ? when[1].trim() : null };
}

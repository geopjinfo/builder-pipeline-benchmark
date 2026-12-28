/**
 * Cost by model and by seat, the track line and the timer waits of one run, read from its stream-json transcript.
 *
 * Why: the kit arm's cost is split over an orchestrator and several seats, each on its own model. The record's
 * `costUsd` and `modelUsage` give the total and the per-model split; this module adds the per-seat split (which
 * seat spent what), the track the run reported, and the timer calls that the foreground rule forbids. Every number
 * is list price from the token counts; the harness states that beside the number.
 */

/** List prices in USD per million tokens: input, output, cache read, cache write (5 minute). The base id is priced
 *  when the transcript carries a context-window suffix such as `claude-opus-5-5[1m]`. An unknown model is unpriced. */
export const RATES = {
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 },
  'claude-opus-5': { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
  'claude-sonnet-5': { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 },
  'claude-haiku-4-5': { input: 1, output: 5, cacheRead: 0.1, cacheWrite: 1.25 },
};

/** Tools that wait instead of working. A pipeline run that calls one of them has left the foreground rule. */
export const TIMER_TOOLS = new Set(['ScheduleWakeup', 'CronCreate', 'Monitor']);
export const TRACKS = ['SOLO', 'SMALL', 'MEDIUM', 'FIX', 'RULINGS', 'ADDITIVE', 'FULL'];
const TRACK_RE = /^\**\s*Track:\s*\**\s*(SOLO|SMALL|MEDIUM|FIX|RULINGS|ADDITIVE|FULL)\b/m;
// The sizer's line (kit `size-task`, EXPERIMENTS §31): the track the brief supports before the diff exists. The
// router prints it before the first dispatch; the first one in the orchestrator's text is the reading.
// No line anchor: the host's output cap can glue the size-task result to the text before it, so the line
// does not always start a line (eighth-01: 3 of 30 cells).
const SIZE_RE = /\**\s*SIZE:\s*\**\s*(SOLO|SMALL|MEDIUM|FIX|RULINGS|ADDITIVE|FULL)\b/;
// The hand-back command's last line (kit REQ-2067) and the walk lines (REQ-2068), quoted in the orchestrator's text.
// The orchestrator often quotes the line in backticks or after a short label, bold or plain, ending in a colon
// (eighth-01: 10 of 30 cells; ninth-01: 4 more). A mention inside a sentence ("the first run ended `HANDBACK:
// refused`") is not a verdict and does not match: the prefix must be labels and punctuation only.
const LINE_PREFIX = String.raw`(?:[\s>*_#\`-]|\*\*[^*\n]{0,30}\*\*|[A-Za-z][A-Za-z -]{0,24}:)*`;
const HANDBACK_RE = new RegExp(`^${LINE_PREFIX}\\s*HANDBACK:\\s*(clean|refused)\\b`, 'gim');
const WALK_RE = new RegExp(`^${LINE_PREFIX}\\s*WALK\\s+\\d+\\s*:`, 'gim');
// Kit instruction files a run loaded: a Read call on a `.claude/...` path, `CLAUDE.md` or `PIPELINE_PROFILE.md`, a Skill
// call (`skill:<name>`), or a `.claude/...` path named in a Bash command (the smart-mode keep rule counts them per cell).
const KIT_FILE_RE = /(?:^|[\\/])(?:\.claude[\\/]|CLAUDE\.md$|PIPELINE_PROFILE\.md$)/;
const KIT_PATH_IN_TEXT_RE = /\.claude[\\/][\w./\\-]+/g;
function kitPath(p) { return p.replace(/^.*?([\\/]\.claude[\\/]|[\\/](?=CLAUDE\.md$|PIPELINE_PROFILE\.md$))/, '$1').replace(/^[\\/]/, ''); }

export function rateFor(model) {
  if (!model) return null;
  const id = String(model).replace(/\[.*\]$/, '').replace(/^.*\//, '');
  return RATES[id] || null;
}

/** USD for one usage block at list price, or null when the model is unpriced. */
export function priceUsage(model, u) {
  const r = rateFor(model);
  if (!r || !u) return null;
  return ((u.input_tokens || 0) * r.input + (u.output_tokens || 0) * r.output + (u.cache_read_input_tokens || 0) * r.cacheRead + (u.cache_creation_input_tokens || 0) * r.cacheWrite) / 1e6;
}

/**
 * Read the events of a transcript. Returns { track, trackLine, size, sizeLine, kitFilesRead, timerWaits, seats, unpricedModels }.
 * - size, sizeLine: the first `SIZE: <TRACK>` line in the orchestrator's own text or in a tool result on its turn (the
 *   sizer's reading, printed by `size-task`), or null.
 * - kitFilesRead: distinct kit instruction files the orchestrator loaded: Read paths (`.claude/...`, `CLAUDE.md`,
 *   `PIPELINE_PROFILE.md`), Skill calls (`skill:<name>`) and `.claude/...` files named in Bash commands.
 * - track: the last `Track: <TRACK>` line in the orchestrator's own text, or null. The last message of a run that
 *   waited on a timer is the timer's reply, so the report is read from any orchestrator message, not the final one.
 * - timerWaits: orchestrator tool_use calls to a timer tool.
 * - seats: per seat (the dispatched subagent_type, or `orchestrator`): messages, tokens, costUsd, models.
 */
export function usageIn(events) {
  const dispatch = {};
  const seats = {};
  const seen = new Set();
  const unpriced = new Set();
  let track = null, trackLine = null, size = null, sizeLine = null, timerWaits = 0;
  const kitFiles = new Set();
  // the eighth-01 readings (kit pipeline-smart-4 keep rules): seats the host started in the background or stopped,
  // the hand-back command's verdict and whether a refusal was carried into the report, the walk lines, the gate
  let asyncLaunches = 0, seatsStopped = 0, tasksStopped = 0, handbackCheckRuns = 0, stopHookEvents = 0;
  let handback = null, handbackRefusedAccepted = false, handbackReasons = '', walkLines = 0, lastTopText = '';
  for (const ev of events) {
    if (ev.type === 'system' && ev.subtype === 'task_notification' && ev.status === 'stopped') {
      tasksStopped++;
      if (!ev.owned_by_subagent && ev.tool_use_id && dispatch[ev.tool_use_id]) seatsStopped++;
    }
    // a Stop hook that blocked the stop is fed back to the session as hook feedback (the report gate's continuation)
    if (ev.type !== 'assistant' && /Stop hook feedback|hook_event_name":"Stop"|hookEventName":"Stop"/.test(JSON.stringify(ev))) stopHookEvents++;
    if (ev.type === 'user' && !ev.parent_tool_use_id && ev.message?.content) {
      for (const c of ev.message.content) if (c.type === 'tool_result') {
        const t = typeof c.content === 'string' ? c.content : (Array.isArray(c.content) ? c.content.map((x) => x?.text || '').join('\n') : '');
        if (/Async agent launched/.test(t)) asyncLaunches++;
        // the sizer's line usually arrives as the size-task command's output, a tool result on the orchestrator's turn
        const z = size === null ? t.match(SIZE_RE) : null;
        if (z) { size = z[1]; sizeLine = t.slice(z.index, z.index + 200).split('\n')[0]; }
      }
      continue;
    }
    if (ev.type !== 'assistant' || !ev.message) continue;
    const top = !ev.parent_tool_use_id;
    for (const c of ev.message.content || []) {
      if (c.type === 'tool_use' && top) {
        if ((c.name === 'Task' || c.name === 'Agent') && c.id) dispatch[c.id] = c.input?.subagent_type || 'agent';
        if (TIMER_TOOLS.has(c.name)) timerWaits++;
        if (c.name === 'Read' && typeof c.input?.file_path === 'string' && KIT_FILE_RE.test(c.input.file_path)) kitFiles.add(kitPath(c.input.file_path));
        if (c.name === 'Skill' && typeof c.input?.skill === 'string') kitFiles.add(`skill:${c.input.skill}`);
        if (c.name === 'Bash' && typeof c.input?.command === 'string') for (const p of c.input.command.match(KIT_PATH_IN_TEXT_RE) || []) if (/\.(md|cjs|mjs|json)$/.test(p)) kitFiles.add(p);
        if (c.name === 'Bash' && typeof c.input?.command === 'string' && /handback-check/.test(c.input.command)) handbackCheckRuns++;
      }
      if (c.type === 'text' && top && typeof c.text === 'string') {
        lastTopText = c.text;
        const m = c.text.match(TRACK_RE);
        if (m) { track = m[1]; trackLine = c.text.slice(m.index, m.index + 200).split('\n')[0]; }
        // the verdict is the last line that opens with HANDBACK:; when the orchestrator folded it into a sentence
        // ("Hand-back, quoted from the last run: `HANDBACK: clean`. The first run read `HANDBACK: refused …`"), the
        // first quoted one is the verdict and the later ones are history (ninth-01: 1 of 30 cells)
        const h = [...c.text.matchAll(HANDBACK_RE)].at(-1) || /`HANDBACK:\s*(clean|refused)\b/i.exec(c.text);
        if (h) {
          handback = h[1].toLowerCase();
          handbackRefusedAccepted = handback === 'refused' && !/\bNeeds a human\b/i.test(c.text.slice(h.index));
          // the reasons in the parentheses of a refusal, as the kit prints them (ninth-01: a false test-edit refusal)
          const paren = /refused\s*\(([^)\n]*)\)/i.exec(c.text.slice(h.index, h.index + 300));
          handbackReasons = paren ? paren[1].trim() : '';
        }
        const z = size === null ? c.text.match(SIZE_RE) : null;
        if (z) { size = z[1]; sizeLine = c.text.slice(z.index, z.index + 200).split('\n')[0]; }
      }
    }
    const u = ev.message.usage;
    const id = ev.message.id;
    if (!u || (id && seen.has(id))) continue;
    if (id) seen.add(id);
    const seat = top ? 'orchestrator' : (dispatch[ev.parent_tool_use_id] || 'agent');
    const s = (seats[seat] ??= { messages: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, costUsd: 0, models: {} });
    s.messages++;
    s.input += u.input_tokens || 0; s.output += u.output_tokens || 0;
    s.cacheRead += u.cache_read_input_tokens || 0; s.cacheWrite += u.cache_creation_input_tokens || 0;
    const model = ev.message.model || 'unknown';
    s.models[model] = (s.models[model] || 0) + 1;
    const c = priceUsage(model, u);
    if (c === null) unpriced.add(model); else s.costUsd += c;
  }
  for (const s of Object.values(seats)) s.costUsd = Math.round(s.costUsd * 1e6) / 1e6;
  walkLines = (lastTopText.match(WALK_RE) || []).length;
  return {
    track, trackLine, size, sizeLine, kitFilesRead: [...kitFiles].sort(), timerWaits, seats, unpricedModels: [...unpriced],
    asyncLaunches, seatsStopped, tasksStopped, handback, handbackRefusedAccepted, handbackReasons, walkLines, handbackCheckRuns, stopHookEvents,
    trackInLastMessage: TRACK_RE.test(lastTopText),
  };
}

/** The same, from the transcript text. */
export function usageInText(text) {
  const events = [];
  for (const line of String(text).split('\n')) {
    if (!line.trim()) continue;
    try { events.push(JSON.parse(line)); } catch { /* a partial line at the end of a killed run */ }
  }
  return usageIn(events);
}

/** `{ model: costUSD }` from the result event's modelUsage, with the harness's own price as the fallback. */
export function costByModel(modelUsage) {
  const out = {};
  for (const [model, v] of Object.entries(modelUsage || {})) out[model] = typeof v.costUSD === 'number' ? v.costUSD : null;
  return out;
}

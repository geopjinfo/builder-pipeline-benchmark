import assert from 'node:assert/strict';
import { test } from 'node:test';
import { usageIn, usageInText, priceUsage, costByModel } from './usage.mjs';

const msg = (id, model, usage, content, parent = null) => ({ type: 'assistant', parent_tool_use_id: parent, message: { id, model, usage, content } });
const text = (t) => ({ type: 'text', text: t });
const use = (name, id, input = {}) => ({ type: 'tool_use', name, id, input });
const U = { input_tokens: 10, output_tokens: 100, cache_read_input_tokens: 1000, cache_creation_input_tokens: 500 };

test('priceUsage: list price per model, the context-window suffix is stripped, an unknown model is unpriced', () => {
  assert.equal(priceUsage('claude-sonnet-5-5', U), (10 * 2 + 100 * 10 + 1000 * 0.2 + 500 * 2.5) / 1e6);
  assert.equal(priceUsage('claude-opus-5-5[1m]', U), (10 * 4 + 100 * 20 + 1000 * 0.2 + 500 * 5) / 1e6);
  assert.equal(priceUsage('other-model', U), null);
});

test('usageIn: the seat split follows parent_tool_use_id and the dispatched subagent_type; repeated message ids count once', () => {
  const events = [
    msg('m1', 'claude-sonnet-5-5', U, [text('Starting'), use('Task', 't1', { subagent_type: 'module-builder' })]),
    msg('m1', 'claude-sonnet-5-5', U, [text('Starting')]),
    msg('s1', 'claude-opus-5-5', U, [text('building')], 't1'),
    msg('s2', 'claude-opus-5-5', U, [text('done')], 't1'),
    msg('m2', 'claude-sonnet-5-5', U, [text('Track: SMALL — 1 source file in src/report\nPhases: 0 run')]),
  ];
  const u = usageIn(events);
  assert.equal(u.seats.orchestrator.messages, 2);
  assert.equal(u.seats['module-builder'].messages, 2);
  assert.deepEqual(u.seats['module-builder'].models, { 'claude-opus-5-5': 2 });
  assert.equal(u.seats['module-builder'].costUsd, Math.round(2 * priceUsage('claude-opus-5-5', U) * 1e6) / 1e6);
  assert.equal(u.track, 'SMALL');
  assert.equal(u.trackLine, 'Track: SMALL — 1 source file in src/report');
  assert.equal(u.timerWaits, 0);
  assert.deepEqual(u.unpricedModels, []);
  assert.equal(u.size, null);
  assert.deepEqual(u.kitFilesRead, []);
});

test('usageIn: the sizer line is the first SIZE: in the orchestrator text; kit instruction reads are listed once each', () => {
  const events = [
    msg('m1', 'claude-sonnet-5-5', U, [text('SIZE: FIX — 4 enumerated findings\nload: references/track-fix.md'),
      use('Read', 'r1', { file_path: '/w/repo/.claude/skills/build-module-pipeline/SKILL.md' }),
      use('Read', 'r2', { file_path: '/w/repo/.claude/skills/build-module-pipeline/references/track-fix.md' }),
      use('Read', 'r3', { file_path: '/w/repo/PIPELINE_PROFILE.md' }),
      use('Read', 'r4', { file_path: '/w/repo/src/api/app.ts' })]),
    msg('m2', 'claude-sonnet-5-5', U, [text('SIZE: SMALL — a second reading is not the first'), use('Read', 'r5', { file_path: '/w/repo/.claude/skills/build-module-pipeline/SKILL.md' })]),
    msg('s1', 'claude-sonnet-5-5', U, [text('SIZE: FULL in a seat'), use('Read', 'r6', { file_path: '/w/repo/.claude/agents/module-builder.md' })], 'r9'),
    msg('m3', 'claude-sonnet-5-5', U, [text('Track: ADDITIVE — escalated\nPhases: 1 run')]),
  ];
  const u = usageIn(events);
  assert.equal(u.size, 'FIX');
  assert.equal(u.sizeLine, 'SIZE: FIX — 4 enumerated findings');
  assert.equal(u.track, 'ADDITIVE');
  assert.deepEqual(u.kitFilesRead, ['.claude/skills/build-module-pipeline/SKILL.md', '.claude/skills/build-module-pipeline/references/track-fix.md', 'PIPELINE_PROFILE.md']);
});

test('usageIn: the sizer line is read from the size-task command result on the orchestrator turn; Skill and Bash loads count as kit files', () => {
  const toolResult = (id, content, parent = null) => ({ type: 'user', parent_tool_use_id: parent, message: { content: [{ type: 'tool_result', tool_use_id: id, content }] } });
  const events = [
    msg('m1', 'claude-sonnet-5-5', U, [use('Skill', 'k1', { skill: 'build-module-pipeline' })]),
    msg('m2', 'claude-sonnet-5-5', U, [use('Bash', 'b1', { command: 'node .claude/skills/build-module-pipeline/scripts/size-task.mjs --brief brief.md && wc -l .claude/skills/build-module-pipeline/SKILL.md' })]),
    toolResult('b1', 'SIZE: ADDITIVE — 2 modules named (core, transfers), limit 1\nload: full-pipeline.md\n77 .claude/skills/build-module-pipeline/SKILL.md'),
    toolResult('x1', [{ type: 'text', text: 'SIZE: SMALL — a seat ran the sizer' }], 'r9'),
    msg('m3', 'claude-sonnet-5-5', U, [use('Read', 'r1', { file_path: '/w/repo/.claude/skills/build-module-pipeline/full-pipeline.md' }), text('Track: ADDITIVE — 2 modules named (core, transfers), limit 1\nPhases: 1 run')]),
  ];
  const u = usageIn(events);
  assert.equal(u.size, 'ADDITIVE');
  assert.equal(u.sizeLine, 'SIZE: ADDITIVE — 2 modules named (core, transfers), limit 1');
  assert.deepEqual(u.kitFilesRead, ['.claude/skills/build-module-pipeline/SKILL.md', '.claude/skills/build-module-pipeline/full-pipeline.md', '.claude/skills/build-module-pipeline/scripts/size-task.mjs', 'skill:build-module-pipeline']);
});

test('usageIn: the track comes from the last orchestrator message with a Track line, not the final message; timer calls are counted', () => {
  const events = [
    msg('m1', 'claude-sonnet-5-5', U, [text('**Track: ADDITIVE** — new table\nPhases: 1 run'), use('ScheduleWakeup', 'w1', { delaySeconds: 300 })]),
    msg('m2', 'claude-sonnet-5-5', U, [text('That scheduled step is already done, so I took no new action.'), use('ScheduleWakeup', 'w2', {})]),
    msg('x1', 'claude-sonnet-5-5', U, [text('seat text with Track: FULL inside, not the orchestrator')], 'unknown-parent'),
  ];
  const u = usageIn(events);
  assert.equal(u.track, 'ADDITIVE');
  assert.equal(u.timerWaits, 2);
  assert.equal(u.seats.agent.messages, 1);
});

test('usageInText: a partial last line is skipped; a run without a Track line reads null', () => {
  const lines = [JSON.stringify(msg('m1', 'claude-sonnet-5-5', U, [text('hello')])), '{"type":"assis'].join('\n');
  const u = usageInText(lines);
  assert.equal(u.track, null);
  assert.equal(u.seats.orchestrator.messages, 1);
});

test('costByModel: the result event\'s per-model cost, null when absent', () => {
  assert.deepEqual(costByModel({ 'claude-opus-5-5': { costUSD: 3.5 }, 'claude-sonnet-5-5': {} }), { 'claude-opus-5-5': 3.5, 'claude-sonnet-5-5': null });
});

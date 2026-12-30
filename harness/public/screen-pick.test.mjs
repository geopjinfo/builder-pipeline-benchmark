import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pick } from './screen-pick.mjs';

const cell = (task, resolved, seed = 0) => ({ arm: 'B', seed, task, resolved, costUsd: 0.1, verdictSource: 'run' });

test('keeps the failing tasks in order until want is reached', () => {
  const order = ['t1', 't2', 't3', 't4', 't5'];
  const cells = [cell('t1', true), cell('t2', false), cell('t3', false), cell('t4', true), cell('t5', false)];
  const r = pick(cells, order, { want: 2, max: 10 });
  assert.deepEqual(r.kept, ['t2', 't3']);
  assert.equal(r.screened.length, 3);
  assert.match(r.stop, /^want/);
  assert.equal(r.frozen, true);
});

test('a missing verdict stops the walk and leaves the sample unfrozen; max stops it frozen', () => {
  const order = ['t1', 't2', 't3'];
  const r = pick([cell('t1', true)], order, { want: 5, max: 10 });
  assert.match(r.stop, /^pending: t2/);
  assert.equal(r.frozen, false);
  const r2 = pick([cell('t1', true), cell('t2', false), cell('t3', false)], order, { want: 5, max: 2 });
  assert.deepEqual(r2.kept, ['t2']);
  assert.match(r2.stop, /^max/);
  const r3 = pick([cell('t1', true), cell('t2', false), cell('t3', true)], order, { want: 5, max: 10 });
  assert.match(r3.stop, /^exhausted/);
});

test('only the screen seed of arm B counts', () => {
  const r = pick([cell('t1', false, 1), cell('t1', true, 0)], ['t1'], { want: 1, max: 1 });
  assert.deepEqual(r.kept, []);
});

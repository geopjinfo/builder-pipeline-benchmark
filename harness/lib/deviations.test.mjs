import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { deviationsIn, deviationsFor } from './deviations.mjs';

const prereg = [
  '| Id | Decision | Reason |', '|---|---|---|',
  '| D1 | Arms: E and E-plan. | Written before the run. |',
  '| D2 | Protocol deviation recorded: the gate ran arm E first. | A harness behaviour. |',
  '| D3 | Kit row: `explorers` dropped, which departs from the D1 letter: the trigger never fired. | Read as written. |',
  '| D4 | Grader rule, decided during hard-01 (19 Nov 2026 17:18Z, 12 unsolved cells seen). | Rule read on the cells seen. |',
  '| D5 | Keep rules, written before the run; fourth-01 showed that a rule read on no surface is not a reading. | Before the run. |',
  'Prose that mentions a protocol deviation is not a row.',
].join('\n');

test('deviationsIn: decision rows that record a deviation, a departure or a mid-run change, in order, by id', () => {
  assert.deepEqual(deviationsIn(prereg), [
    { id: 'D2', text: 'Protocol deviation recorded: the gate ran arm E first.' },
    { id: 'D3', text: 'Kit row: `explorers` dropped, which departs from the D1 letter: the trigger never fired.' },
    { id: 'D4', text: 'Grader rule, decided during hard-01 (19 Nov 2026 17:18Z, 12 unsolved cells seen).' },
  ]);
  assert.deepEqual(deviationsIn('| Id | Decision | Reason |\n| D1 | nothing | none |'), []);
});

test('deviationsFor: a missing pre-registration reads null, not an empty list', () => {
  assert.equal(deviationsFor('/nonexistent/x.prereg.md'), null);
});

test('deviationsIn: the committed pre-registrations read as expected', () => {
  const ids = (b) => deviationsFor(fileURLToPath(new URL(`../../batches/${b}.prereg.md`, import.meta.url))).map((d) => d.id);
  assert.deepEqual(ids('hard-01'), ['D148', 'D149']);
  assert.deepEqual(ids('fifth-01'), ['D192']);
  assert.deepEqual(ids('delegation-01'), ['D193', 'D194']);
});

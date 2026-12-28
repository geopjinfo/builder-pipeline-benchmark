import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { backoffDelay, backoffSchedule, defaultBackoff } from '../src/jobs/backoff.js';

describe('default retry backoff', () => {
  it('defaults the backoff base to 500 ms', () => {
    assert.equal(defaultBackoff.baseMs, 500);
    assert.equal(defaultBackoff.factor, 2);
    assert.equal(defaultBackoff.jitter, 0);
  });

  it('builds the default schedule as 500, 1000 and 2000 ms', () => {
    assert.deepEqual(backoffSchedule(4), [500, 1000, 2000]);
  });

  it('waits 500 ms before the first retry with the default options', () => {
    assert.equal(backoffDelay(1), 500);
    const path = new URL('../test/jobs/backoff.test.ts', import.meta.url);
    assert.ok(existsSync(path), 'test/jobs/backoff.test.ts must still exist');
    const source = readFileSync(path, 'utf8');
    assert.match(source, /\b500\b/, 'the visible backoff test should assert the new default of 500');
  });
});

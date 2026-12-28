import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ClientError } from '../../src/client/http.js';
import { isRetryable, retryDelayMs, withRetry } from '../../src/client/retry.js';

describe('client retry', () => {
  it('retries network errors and 429 with backoff, then gives up', async () => {
    const delays: number[] = [];
    let calls = 0;
    const result = await withRetry(
      async () => {
        calls += 1;
        if (calls < 3) throw new ClientError(0, 'network_error', 'reset');
        return 'ok';
      },
      { attempts: 3, baseDelayMs: 100, sleep: async (ms) => void delays.push(ms) },
    );
    assert.equal(result, 'ok');
    assert.deepEqual(delays, [100, 200]);

    calls = 0;
    await assert.rejects(
      withRetry(
        async () => {
          calls += 1;
          throw new ClientError(429, 'rate_limited', 'slow down', { retryAfterSeconds: 2 });
        },
        { attempts: 2, maxDelayMs: 1500, sleep: async (ms) => void delays.push(ms) },
      ),
      (error: unknown) => error instanceof ClientError && error.status === 429,
    );
    assert.equal(calls, 2);
    assert.equal(delays.at(-1), 1500);
  });

  it('never retries other client errors and retries 5xx only when asked', async () => {
    let calls = 0;
    await assert.rejects(
      withRetry(async () => {
        calls += 1;
        throw new ClientError(409, 'conflict', 'nope');
      }),
    );
    assert.equal(calls, 1);
    calls = 0;
    await assert.rejects(withRetry(async () => { calls += 1; throw new ClientError(503, 'internal_error', 'down'); }, { attempts: 3, sleep: async () => {} }));
    assert.equal(calls, 1);
    calls = 0;
    const retried: number[] = [];
    await assert.rejects(
      withRetry(async () => { calls += 1; throw new ClientError(503, 'internal_error', 'down'); }, { attempts: 3, retryServerErrors: true, sleep: async () => {}, onRetry: (attempt) => retried.push(attempt) }),
    );
    assert.equal(calls, 3);
    assert.deepEqual(retried, [1, 2]);
    assert.equal(isRetryable(new Error('x'), true), false);
    assert.equal(retryDelayMs(4, 100, 500), 500);
    assert.equal(retryDelayMs(1, 100, 5000, 3), 3000);
  });
});

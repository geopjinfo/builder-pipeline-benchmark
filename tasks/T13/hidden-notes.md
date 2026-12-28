# T13 hidden tests (hidden/attempt-module.test.ts)

| Test | Prompt sentence |
| --- | --- |
| moves the attempt lifecycle to src/jobs/attempt.ts | "Move the attempt lifecycle into a new module `src/jobs/attempt.ts`" + "`src/jobs/attempt.ts` exports these named functions and types" (`startAttempt`, `runAttempt`, `finishAttempt`, `scheduleRetry`, `markDead`) |
| keeps src/jobs/queue.ts under 250 lines | "It must be under 250 lines." |
| runAttempt reports success, the handler error, or the missing handler | "A handler that resolves gives `{ status: 'succeeded' }`. A handler that throws ... gives `{ status: 'failed', error }` with the thrown error ... When `handler` is `undefined` the outcome is failed with an `UnknownJobTypeError` for the job type, and nothing runs." |
| runAttempt fails with a JobTimeoutError when the handler exceeds the job timeout | "It runs the handler ... under the job's `timeoutMs` ... (a `JobTimeoutError` on timeout)." |
| startAttempt and finishAttempt record a successful attempt | "`startAttempt(job, deps)` returns `{ attempt, startedAt, context }` ... records the start in the metrics" + "On success it stores the job as `succeeded` ... records the success and its duration in the metrics" |
| finishAttempt counts the failure and dead-letters an exhausted or unknown job, otherwise retries | "On failure it records the failure ... increments `timedOut` for a `JobTimeoutError`, then calls `markDead` when the attempt reached `job.maxAttempts` or the error is an `UnknownJobTypeError`, and `scheduleRetry` otherwise." |
| scheduleRetry stores the job as pending with the backoff delay | "`scheduleRetry(job, attempt, error, now, deps)` stores the job as `pending` ... `runAt` set to `now` plus the backoff delay ... increments the `retried` counter" |
| markDead stores the job as dead with the error message | "`markDead(job, attempt, error, now, deps)` stores the job as `dead` ... `updatedAt` and `finishedAt` set to `now`, increments the `dead` counter" |
| [keeps] the public exports of src/jobs/index.ts are unchanged | "Every public export of `src/jobs/index.ts` stays unchanged; do not add the new module to it." |
| [keeps] success, retry, timeout and dead-letter journeys through the queue are unchanged | "Every stored job, metric, log line and return value stays byte-for-byte identical." (success, failure-then-retry on the manual clock, timeout, dead letter and unknown type through `drain`) |

Base run: 8/10 fail (the 2 `[keeps]` tests pass on base by design). The eight structural and lifecycle tests fail on base because `src/jobs/attempt.ts` does not exist (the import fails) or `queue.ts` is 321 lines.

Note: the design draft asked for `queue.ts` under 200 lines. Moving the lifecycle alone (90 lines of the 321) leaves the queue at about 235 to 240 lines in a well-styled solution, so the prompt and the test use 250. Reaching 200 would need the polling loop or `enqueue` to move too, which the ticket keeps in `queue.ts`.

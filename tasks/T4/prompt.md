Bug in the job queue (`src/jobs`): when a job handler runs past its `timeoutMs`, the queue records the attempt as timed out and schedules a retry, but the first handler invocation keeps running in the background. Its side effects happen anyway, and when the retry runs the side effects happen a second time. In production this sent the same notification twice.

Fix it so that:

- The handler context (`JobContext`) carries an `AbortSignal` named `signal`. The signal is aborted when the attempt times out, so a handler can stop its work and skip its side effects. The reason of the abort is a `JobTimeoutError`.
- A handler invocation that settles after its attempt has timed out has no effect on the job: it does not change the job's status, `attempts`, `lastError` or `finishedAt`, and it does not increment the `succeeded`, `failed` or `retried` metrics. The timeout itself is counted once, as it is today (`timedOut`, `failed`, and `retried` when a retry follows); the late settlement adds nothing.
- The retry of a timed-out attempt does not start while the previous invocation of the same job is still running if the queue can tell; if it cannot, the late result is ignored as above. Either way the job's recorded `attempts` goes up by exactly one per attempt.
- Existing behaviour for jobs that succeed, fail with an error, or hit `maxAttempts` is unchanged. `drain()` with the manual clock still completes without real waiting.

Add tests that reproduce the double side effect before the fix and show it is gone after.

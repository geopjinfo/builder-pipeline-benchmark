# T4 hidden tests (hidden/timeout-side-effects.test.ts)

| Test | Prompt sentence |
| --- | --- |
| passes an AbortSignal named signal in the handler context | "The handler context (`JobContext`) carries an `AbortSignal` named `signal`." |
| aborts the signal with a JobTimeoutError reason when the attempt times out | "The signal is aborted when the attempt times out ... The reason of the abort is a `JobTimeoutError`." |
| ignores a late resolution: status, attempts, lastError and finishedAt stay as recorded by the timeout | "A handler invocation that settles after its attempt has timed out has no effect on the job: it does not change the job's status, `attempts`, `lastError` or `finishedAt`" |
| does not count the late result in the succeeded, failed or retried metrics | "and it does not increment the `succeeded`, `failed` or `retried` metrics." |
| counts timedOut and retried exactly once for a timed-out attempt | "Only `timedOut` and `retried` from the timeout itself are counted, once." |
| runs the retry after a timeout and lets it succeed with attempts going up by one per attempt | "schedules a retry" / "Either way the job's recorded `attempts` goes up by exactly one per attempt." |
| performs the side effect once when the handler respects the signal | "so a handler can stop its work and skip its side effects" / "the side effects happen a second time" (the bug) |
| keeps the double side effect away even when the late invocation finishes after the retry started | "In production this sent the same notification twice." / "if it cannot, the late result is ignored as above" |
| moves a job that times out on every attempt to dead letters with one attempt recorded per timeout | "hit `maxAttempts` is unchanged" + "`attempts` goes up by exactly one per attempt" |
| leaves ordinary success, error failure and maxAttempts behaviour unchanged and never aborts their signals | "Existing behaviour for jobs that succeed, fail with an error, or hit `maxAttempts` is unchanged. `drain()` with the manual clock still completes without real waiting." |

Base run: 10/10 fail. On the base code a late handler result is already discarded by `Promise.race`, so the "late result" tests fail on base through their precondition that the context carries an `AbortSignal` (the shared helper asserts it before the invariant). The handlers used settle on abort, so a solution that defers the retry until the previous invocation has finished does not deadlock `drain()`.

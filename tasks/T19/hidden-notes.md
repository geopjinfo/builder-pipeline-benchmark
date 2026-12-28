# T19 hidden tests (hidden/stale-jobs.test.ts)

Eight tests run once per store (MemoryJobStore, SqliteJobStore), plus two lifecycle tests: 18 in total.

| Test | Prompt sentence |
| --- | --- |
| returns a stale running job to pending as a failed attempt with backoff | "`attempts` grows by one, `lastError` becomes `Attempt interrupted`, ... status `pending`, `runAt` is now plus the queue's backoff delay for that attempt number, `finishedAt` null ... `updatedAt` is the recovery time" |
| leaves a running job alone while its timeout has not passed | "stale when `updatedAt + timeoutMs` is at or before the current time ... A running job whose timeout has not passed is left alone." |
| moves a stale job on its last attempt to the dead letters | "when that was its last attempt, it goes to the dead letters (status `dead`, `finishedAt` now)" |
| does not touch pending, succeeded or dead jobs and returns 0 when nothing is stale | "Pending, succeeded and dead jobs are never touched." and "returns how many it recovered" |
| recovers every stale job in one call | "recovers every stale job" |
| counts recovered, failed and retried or dead in the metrics | the metrics bullet |
| runs a recovered job again through drain after its backoff delay | "`drain()` recovers them before it claims its first job, so a recovered job runs again in the same drain after its backoff delay" |
| does not claim a recovered job before its retry time | "A retried job is not claimed before its `runAt`." |
| recovers stale jobs when the queue starts | "`start()` recovers stale jobs once before it begins polling" |
| exposes the recovered counter in the metrics snapshot and reset | "a new counter `recovered` (... present in `MetricsSnapshot`, zero after `reset`)" |

Base run: 18/18 fail (`recoverStale` and the counter do not exist).

Traps: stale must be computed from `updatedAt` with the queue's clock, not `Date.now()`, or the manual-clock tests fail. The interrupted attempt counts toward `maxAttempts`: a job with `attempts: 2, maxAttempts: 3` dies. The retry delay uses the queue's backoff for attempt number `attempts + 1` (100 ms with the test options), and the drain must wait for it (the manual clock's `sleep` advances time). The stores' `listByStatus` has a limit of 100, so the reference pages until no stale job is left.

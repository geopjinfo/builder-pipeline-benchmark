Incident in the job queue (`src/jobs`): the API process was killed while two jobs were running. After the restart the two jobs stayed in status `running` for ever. Nothing claims a running job, so they were never retried and never moved to the dead letters, and their idempotency keys blocked new jobs of the same kind.

Fix it so that an interrupted attempt is recovered:

- A running job is stale when its timeout has passed since it was claimed. The stores record the claim time in the job's `updatedAt`, so the job is stale when `updatedAt + timeoutMs` is at or before the current time of the queue's clock. A running job whose timeout has not passed is left alone.
- `JobQueue.recoverStale()` recovers every stale job and returns how many it recovered. The interrupted attempt counts as a failed attempt, exactly like an attempt whose handler threw: `attempts` grows by one, `lastError` becomes `Attempt interrupted`, and either the job is retried (status `pending`, `runAt` is now plus the queue's backoff delay for that attempt number, `finishedAt` null) or, when that was its last attempt, it goes to the dead letters (status `dead`, `finishedAt` now). `updatedAt` is the recovery time. Pending, succeeded and dead jobs are never touched.
- Recovery counts in the metrics: a new counter `recovered` (one per recovered job, present in `MetricsSnapshot`, zero after `reset`), plus `failed` for the attempt and `retried` or `dead` as for any failed attempt. `started` and `succeeded` do not change.
- `start()` recovers stale jobs once before it begins polling, and `drain()` recovers them before it claims its first job, so a recovered job runs again in the same drain after its backoff delay. A retried job is not claimed before its `runAt`.
- Both stores (`MemoryJobStore`, `SqliteJobStore`) behave the same. Do not change the `JobStore` interface.

Add tests.

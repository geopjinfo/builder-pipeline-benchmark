# T11 hidden tests (hidden/job-priority.test.ts)

| Test | Prompt sentence |
| --- | --- |
| defaults the priority to 5 on the job record | "The default is 5." / "The job record (`Job`) carries the priority in a field named `priority`." |
| stores the given priority on the job record in both stores | "`enqueue(type, payload, options)` takes an optional `priority` option." / "A job returned by `enqueue` or `getJob`, or read back from either store, has it." |
| rejects a priority outside 0 to 9 or a non-integer with a RangeError and stores no job | "A value outside 0 to 9, or a value that is not an integer, is rejected at enqueue with a `RangeError`, and no job is stored." |
| claims due jobs by priority, then runAt, then insert order in the memory store | "Both stores ... hand out due jobs in this order: higher priority first, then earlier `runAt`, then enqueue order." (MemoryJobStore) |
| claims due jobs by priority, then runAt, then insert order in the sqlite store | same sentence, for SqliteJobStore; "The SQLite store needs a `priority` column." |
| runs a higher-priority due job before a lower one enqueued earlier through the queue | "So a due job with a higher priority runs before a due job with a lower priority, even when the lower one was enqueued first or has an earlier `runAt`." + "Metrics are unchanged." |
| [keeps] does not run a higher-priority job that is not due before a due lower-priority job | "A job that is not due yet never runs before a due job, whatever its priority." |
| adds the priority column to a jobs table created without it and reads old rows as priority 5 | "When the store opens a database whose `jobs` table already exists without the column, it adds the column. Rows that existed before read back with priority 5." |
| keeps the priority when a dead job is revived with retryDead | "A dead job revived with `retryDead` keeps its priority." |
| returns the existing job with its original priority on a duplicate idempotency key | "Deduplication by `idempotencyKey` is unchanged: a second enqueue with the same type and key returns the existing job with its original priority, whatever priority the second call passed." |

Base run: 9/10 fail; the `[keeps]` test passes on base and on the reference. The hidden tests pass `priority` through a local type cast so they compile against the base `EnqueueOptions`; the base ignores the option and the ordering and record assertions fail. The sqlite ordering tests set distinct `createdAt` values (the manual clock is advanced between enqueues) because the store breaks `runAt` ties on `created_at`.

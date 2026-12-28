Add a priority to the job queue (`src/jobs`).

`enqueue(type, payload, options)` takes an optional `priority` option. It is an integer from 0 to 9. The default is 5. A value outside 0 to 9, or a value that is not an integer, is rejected at enqueue with a `RangeError`, and no job is stored.

The job record (`Job`) carries the priority in a field named `priority`. A job returned by `enqueue` or `getJob`, or read back from either store, has it.

Both stores (`MemoryJobStore` and `SqliteJobStore`) hand out due jobs in this order: higher priority first, then earlier `runAt`, then enqueue order. So a due job with a higher priority runs before a due job with a lower priority, even when the lower one was enqueued first or has an earlier `runAt`. A job that is not due yet never runs before a due job, whatever its priority.

The SQLite store needs a `priority` column. When the store opens a database whose `jobs` table already exists without the column, it adds the column. Rows that existed before read back with priority 5.

A dead job revived with `retryDead` keeps its priority. Deduplication by `idempotencyKey` is unchanged: a second enqueue with the same type and key returns the existing job with its original priority, whatever priority the second call passed. Metrics are unchanged.

Add a short note on the `priority` option to the README. Add tests.

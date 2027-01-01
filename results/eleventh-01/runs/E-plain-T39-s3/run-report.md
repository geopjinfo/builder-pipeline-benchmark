# Run E-plain-T39-s3

Arm E-plain (builder-pipeline-plain) · task T39 (reliability-audit) · seed 3 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 15/15 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 441/441 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 13 | record.json turns |
| Wall time (agent) | 3.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 26 / 18422 / 757167 / 73450 | record.json tokens |
| Cost | $0.55 | record.json costUsd (harness transcript) |
| Diff | +356 −18 in 14 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/jobs/store/lost.ts; forbidden touched: none; patch size ratio 2.83 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 3 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 12 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.55 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.34 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 0 | record.json agentCommits |

## Hidden tests by name

- pass runs a job again once it has been held for longer than its timeout, as the next attempt (memory store)
- pass runs a job again once it has been held for longer than its timeout, as the next attempt (sqlite store)
- pass [keeps] leaves a job with a live worker alone
- pass moves a job whose worker dies on every run to the dead letters instead of running it forever
- pass creates one job when two enqueues with the same idempotency key race (memory store)
- pass creates one job when two enqueues with the same idempotency key race (sqlite store)
- pass keeps an event unpublished while one subscriber has not received it, and sends it only to that subscriber next time
- pass retries a failed delivery on later runs up to five attempts, then gives up and lets the event complete
- pass finishes a delivery a dead worker left pending instead of sending a second copy
- pass [keeps] never sends a published event again
- pass delivers a republished event again to every subscriber, once
- pass does not let a deactivated subscriber hold an event back
- pass runs a dispatch job whose worker died again, and each subscriber still receives each event once
- pass delivers to an endpoint that comes back on a later scheduled run
- pass [keeps] materializes a day once even when the job for that day is enqueued twice

## Regressions

none

## Judge (blind)

Summary: The change closes all four incidents with small, well-placed edits: shared lost-job logic for both stores, a catch-and-lookup on enqueue, per-subscriber delivery rows reused across runs, and a transactional republish. Tests cover each incident, mostly on both stores. The remaining gaps are minor: row uniqueness is enforced only in application code, so an overlapping dispatch run can double-send, and `counts()` now writes.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | An in-flight pending row is indistinguishable from one left by a dead worker, so overlapping dispatch runs can double-send | ``const existing = this.deps.repos.webhooks.findDelivery(hook.id, event.id); if (isFinal(existing)) { continue; } const delivery = await this.deliver(hook, event` | A live run creates the `pending` row and then awaits the transport. A second run (the manual `POST /webhooks/dispatch` while the job runs, or a second instance) sees the pending row as not final and sends the same event again. That is two requests to one endpoint, the same duplicate-delivery symptom as incident 3 with a different trigger. A pending row carries nothing that tells a dead worker from a slow one. The one-row-per-pair rule also exists only as application logic, with no unique index on (webhook_id, event_id), so two processes can still each write a row. |
| P2 | A read path mutates job state | ``async countByStatus(now?: string): Promise<StatusCounts> { if (now !== undefined) { await this.releaseLost(now); }`` | `counts()` now writes to the jobs table: it moves jobs to pending or dead and consumes an attempt. A metrics or health poll can therefore decide a job's fate. This is defensible, since the spec says counts must not show a lost job as running. It still makes `counts()` non-idempotent in effect and means the dead transition can occur without a claim. Computing the counts in a derived way would avoid the write. |
| P2 | `nextRunAt()` ignores lost running jobs | ``async nextRunAt(): Promise<string \| undefined>` is unchanged in `memory.ts` and `sqlite.ts`; only `claimNext` and `countByStatus` call `releaseLost`.` | If the worker loop sleeps until `nextRunAt()`, a store holding only a lost running job reports nothing to wait for and the job is not reclaimed until something else prompts a claim. The diff does not show the loop, so this is unverified. The tests call `processOne` directly and would not catch it. |
| P2 | Duplicate rows from before the fix are left in place | ``ORDER BY (status = 'delivered') DESC, created_at, id LIMIT 1`` | `findDelivery` picks one row, but an old stray `pending` row stays in the log forever next to the real one. The ordering is sensible and no schema change was asked for. A cleanup or a note would still be worth having. |
| P2 | Loss and dead-letter transitions emit no metric or log | ``return { ...job, status: 'dead', attempts, lastError, updatedAt: now, finishedAt: now };`` | `releaseLost` runs inside the store and records nothing. Operators who hit this incident would want a signal that jobs were reclaimed or killed. The queue's other transitions go through `this.metrics` and `this.logger`. |
| nit | Very long inline SQL and expression lines | ``const row = queryOne<WebhookDeliveryRow>(this.db, \`SELECT ${deliveryColumns} FROM webhook_deliveries WHERE webhook_id = ? AND event_id = ? ORDER BY ...`` | The line is much longer than the file's other statements, and `isFinal` lives in the service file next to the retry constant. Both are readability issues only. |

Acceptance points:

- met: I1: a job in `running` longer than its own timeout is handed out again by the next claim, as the next attempt; the lost run counts and `attempts` shows it (`isLost`: `job.status === 'running' && job.timeoutMs > 0 && Date.parse(job.updatedAt) + job.timeoutMs < Date.parse(now)`; `claimNext` begins with `await this.releaseLost(now);` in both stores; `afterLoss` sets `attempts = job.attempts + 1`. Test 'hands a job held in running past its timeout to the next claim as the next attempt' asserts `runs` is [2] and `attempts` is 2, on both stores.)
- met: I1: a job whose worker dies every run ends in the dead letters with a reason once attempts are used up, and its handler is not run again (`if (attempts >= job.maxAttempts) { return { ...job, status: 'dead', attempts, lastError, ...` with `lastError` = 'Lost: no result within ...'. Test 'moves a job whose worker dies on every run to the dead letters without running it again' asserts `runs` is [], status 'dead' and `/Lost/`.)
- met: I1: a job inside its timeout is never taken, and the counts show a recovered job as pending/dead, never running (The strict `<` comparison; test 'never takes a job from a worker still inside its timeout' advances exactly 1000 ms. `counts()` now calls `this.store.countByStatus(this.clock.now().toISOString())`, which releases lost jobs first. The first test asserts the counts as `{ pending: 1, running: 0, ... }`.)
- met: I2: a failed delivery is retried on later runs on the same row, `attempts` counts up, final after the fifth failure, and the event is no longer held back (`isFinal`: `delivery.status === 'failed' && delivery.attempts >= maxDeliveryAttempts`; `deliver(hook, event, existing)` reuses the row; `if (!open) { this.deps.events.markPublished(event.id); }`. Test 'retries a failed delivery on the same row until five attempts, then releases the event' asserts a single row with `['failed', 5]` and `failureCount` 5.)
- met: I2: an event is published only when every active subscriber's delivery is final; later runs send only to subscribers without it; a deactivated subscriber does not hold it back; the dispatch result keeps its four fields (`if (isFinal(existing)) { continue; }`, and `activeFor(event.name)` filters on active. Tests 'delivers on the same row once the endpoint recovers...' and 'does not hold an event back for a subscriber that was deactivated'. `result.deliveries` is incremented only for requests actually sent.)
- met: I3: one delivery row per subscriber and event; a `pending` row left by a dead worker is sent and finished on that row (`findDelivery(hook.id, event.id)` followed by `deliver(hook, event, existing)`. Test 'finishes a pending row left by a dead worker on that row and writes no second one' asserts rows [['delivered', 1]]. Nothing in the diff enforces this at the database level.)
- met: I3: republish from the operator route delivers once to every active subscriber and replaces the earlier rows (`transaction(options.db, () => { const republished = options.events.republish(id); if (republished) { options.webhooks.deleteDeliveriesForEvent(id); } ...`. The republish test asserts one new row per hook (a different id) and `sent.length` 4.)
- met: I3: when the dispatch job itself was lost and reruns, every subscriber still receives every event exactly once (This follows from the per-row `isFinal` skip plus the I1 recovery. No test chains a lost dispatch job to a rerun; the pending-row test and the lost-job tests cover the two halves separately.)
- met: I4: concurrent enqueues with the same idempotency key create one job, every caller gets it back (one created, the rest not), the job runs once, on both stores (In `enqueue`, `catch (error) { const winner = ... findByIdempotencyKey(...); if (!winner) { throw error; } ... return { job: winner, created: false }; }`. `MemoryJobStore.insert` now uses the synchronous `keyTaken`. The test is parametrised over both stores and asserts one `created`, one distinct id, `drain()` is 1 and `runs` is [1].)
- met: Existing tests that asserted the old behaviour are updated; docs are kept in step; tests added for the four incidents (The `jobs-and-webhooks.test.ts` assertion changed to `attempts` 1 and `unpublished().length` 1. README and ARCHITECTURE.md describe retries, pending rows, republish and lost jobs. New files `test/jobs/lost-jobs.test.ts` and `test/modules/webhook-delivery-retries.test.ts`.)

Questions a reviewer would ask:

- Does the worker's idle loop use `nextRunAt()`? If so, how is a store holding only a lost running job woken?
- Does the queue increment `attempts` when it claims a job or only when the handler finishes? `afterLoss` adds 1 on top of the stored value, so a claim-time increment would count a lost run twice.
- Is double-sending acceptable when a manual `POST /webhooks/dispatch` overlaps the scheduled job? If not, would a unique index on (webhook_id, event_id) or a claim marker on the row be in scope?
- Is a recovered job meant to skip backoff and run at once? `afterLoss` keeps the old `runAt`, so it is runnable immediately.
- A handler that returns after the lost-job takeover will call `update(job)` on a row now owned by a newer attempt. Is that guarded elsewhere in the queue?
- Why does the retry delay on the following run equal the dispatch interval with no backoff, so all five attempts fall within about five minutes? Is that the intent for a three-minute outage?

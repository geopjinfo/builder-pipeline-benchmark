# Run E-plain-T39-s2

Arm E-plain (builder-pipeline-plain) · task T39 (reliability-audit) · seed 2 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 15/15 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 443/443 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 14 | record.json turns |
| Wall time (agent) | 5.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 28 / 16875 / 766837 / 63802 | record.json tokens |
| Cost | $0.50 | record.json costUsd (harness transcript) |
| Diff | +379 −21 in 12 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md; forbidden touched: none; patch size ratio 3.03 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 8 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 13 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.50 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.32 | transcript, by parent_tool_use_id |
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

Summary: The change covers all four incidents with clean, well-factored logic: shared `isLost`/`recoverLost` used by both stores, row reuse with a final-state check in dispatch, and a constraint-backed fallback in enqueue. Tests exercise both job stores and the retry, pending-row and republish paths; the remaining gaps are minor: no constraint behind the one-row-per-subscriber rule, a republish bypass, no combined lost-dispatch-job test, and the optional `now` on counts.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | One-row-per-subscriber-and-event is enforced only by read-then-write, not by a constraint | ``const existing = this.deps.repos.webhooks.deliveriesForEvent(event.id);` ... `const delivery = row ?? this.deps.repos.webhooks.createDelivery(hook.id, event.id` | Two dispatch runs overlapping (the `/webhooks/dispatch` route and the scheduled job, or two instances) can both see no row and each create one, then both send. Incident 4 fixed the same class of race for jobs with a constraint-backed fallback, but nothing similar is added for deliveries. Incident 3 asks for exactly one row per subscriber and event. |
| P2 | Events with open retries can hold the head of the batch | ``const events = this.deps.events.unpublished(limit);` together with `if (!open) { this.deps.events.markPublished(event.id); }`` | Failing events now stay unpublished for up to five runs. If at least `limit` events are in that state, newer events wait until the older ones go final. It is bounded, because each run adds an attempt, but the head-of-line delay is not mentioned or tested. |
| P2 | `EventOutbox.republish` stays public and skips the delivery cleanup | ``const event = options.webhooks.republish(id);` (route changed); `deleteDeliveriesForEvent` is called only inside `WebhookService.republish`` | Any other caller of `events.republish` would put the event back with its old final rows in place. Every subscriber would then be skipped as 'final' and the event would be marked published without being sent. The diff does not show whether other callers exist. |
| P2 | Lost-job reclassification depends on the caller passing `now` | ``countByStatus(now?: string): Promise<StatusCounts>;` and `if (now !== undefined) { this.moveLostCounts(counts, now); }`` | Only `JobQueue.counts()` passes `now`. A direct call to `store.countByStatus()`, or `getJob` / `listByStatus('running')`, still reports a lost job as running until the next claim persists the recovery. An optional argument that changes the meaning of the result is easy to forget. |
| P2 | The tests leave two stated expectations without direct coverage | `test/jobs/recovery.test.ts and the 'webhook delivery retries and recovery' block` | No test runs the incident 3 composite case (the dispatch job lost, recovered, and every subscriber still receiving each event once). The incident 4 race on SQLite is covered by in-process `Promise.all` and a mocked lookup, not by a real unique-constraint collision. This does not show that the recovery path works with a real second scheduler. |
| nit | Formatting | ``export const maxDeliveryAttempts = 5;` directly after the imports; `function isFinal(...)` directly after `signPayload`'s closing brace with no blank line; the` | Missing blank lines and an over-long line, inconsistent with the surrounding file. |

Acceptance points:

- met: I1: a running job held longer than its own timeout is treated as lost and handed out again by the next claim, to any worker, as the next attempt; the lost run counts in `attempts` (`claimNext` calls `this.recoverLostJobs(now)` in both stores. `isLost`: `new Date(now).getTime() - new Date(job.updatedAt).getTime() > job.timeoutMs`. `recoverLost` sets `attempts = job.attempts + 1`. Test 'shows the lost run in attempts at claim time' asserts `claimed?.attempts === 1`. Test 'hands a job held past its timeout...' asserts `runs` is `[2]` and the final `attempts` is 2.)
- met: I1: a job whose worker dies on every run ends in the dead letters with a reason once attempts are used up, and its handler is not run again (`if (attempts >= job.maxAttempts) { return { ...job, status: 'dead', attempts, lastError: lostWorkerError ... } }`. Test 'moves a job whose worker dies on every run to the dead letters...' asserts `dead.attempts === 2`, `/Worker lost/` and `runs` equal to `[]`.)
- met: I1: a job inside its timeout is never taken from a live worker; counts show a recovered job as pending or finished, never running (Test 'leaves a running job alone while it is inside its timeout' advances exactly 1000 ms and still sees `running: 1`. `Queue.counts()` now passes `this.clock.now().toISOString()` to `countByStatus`, and both stores reclassify lost jobs. Test asserts `running === 0` and `pending === 1` after the timeout.)
- met: I2: a failed delivery is retried on later runs on the same row, `attempts` counting up, until 5 attempts; after the fifth failure the row is final and the event is released (`isFinal`: `delivery.status === 'failed' && delivery.attempts >= maxDeliveryAttempts`. `deliver(hook, event, row)` reuses the row. Test 'retries a failed delivery on the same row until five attempts...' asserts `rows.length === 1`, `rows[0].attempts === 5` and `unpublished().length === 0`.)
- met: I2: the event is published only when every active subscriber's delivery is final; later runs send only to subscribers that lack a final delivery; a deactivated subscriber no longer holds the event back (`if (row === 'final') { continue; }` and `if (!open) { this.deps.events.markPublished(event.id); }`. The loop runs over `activeFor(event.name)` only. Tests: the 'up' subscriber is sent once (`sent.filter(...).length === 1`), and 'stops holding the event back for a subscriber that was deactivated'.)
- met: I2: the webhook failure count keeps counting every failed attempt; the dispatch result keeps four fields, with `deliveries` equal to the requests sent in the run (Test asserts `failureCount === 5`. `result.deliveries += 1` is incremented only for sent requests. Per-run results such as `{ events: 1, deliveries: 1, delivered: 0, failed: 1 }` are asserted.)
- met: I3: one delivery row per subscriber and event; a pending row left by a dead worker is sent and finished on that row, with no second row (`openDelivery` returns `rows[rows.length - 1]` and `deliver` uses `row ?? createDelivery(...)`. Test 'finishes a pending row left by a dead worker without writing a second row' asserts `rows.length === 1` and `rows[0].id === pending.id`.)
- met: I3: a lost dispatch job that runs again still delivers every event exactly once to every subscriber (This follows from the row reuse plus `isFinal` skipping in `dispatchPending`, together with the incident 1 recovery. No test combines the two, so it is not exercised directly.)
- met: I3: operator republish still delivers once more to every active subscriber and replaces the earlier rows for that event (`WebhookService.republish` runs `events.republish(eventId)` and `deleteDeliveriesForEvent(eventId)` inside `transaction(...)`. The route is changed to `options.webhooks.republish(id)`. Test 'republishing replaces the earlier rows...' asserts `rows.length === 1`, a new id (`notEqual(rows[0].id, first.id)`) and `sent.length === 2`.)
- met: I4: concurrent enqueues with the same idempotency key create one job; all callers get it back, one as created and the rest as not created; the job runs once; on both stores (`insertOrFindExisting` catches the insert error and returns the existing job via `findByIdempotencyKey`; the caller then returns `{ job: stored, created: false }`. The loop over `MemoryJobStore` and `SqliteJobStore` runs 'creates one job for the same idempotency key and runs it once', asserting 1 created, 1 distinct id and `runs === 1`. A separate test covers the lookup-then-insert race.)
- met: Existing tests that asserted the old behaviour are updated, documentation is kept in step, and tests are added for all four incidents (The old assertion `unpublished().length, 0` after a failed delivery becomes `1`. README and ARCHITECTURE are edited for retries, lost jobs and republish. New tests: test/jobs/recovery.test.ts and the 'webhook delivery retries and recovery' block.)

Questions a reviewer would ask:

- Can two dispatch runs overlap in production (route plus scheduler, or two instances)? If so, should (webhook_id, event_id) get a unique index or an atomic claim of the row?
- Are there other callers of `EventOutbox.republish`? Should the delivery cleanup live there instead of in the service?
- If the worker loop sleeps until `nextRunAt()`, does a lost running job ever wake it? A job that is only 'running' contributes no run time, so recovery may wait for some other claim.
- Why does a timeout of 0 or a non-finite timeout mean 'never expires'? Is that the queue's existing meaning of 0?
- A worker that dies after the endpoint accepted the request but before the row is marked delivered will resend. Is at-least-once for that window acceptable, and is it stated anywhere?
- Should a recovered job get backoff, or run immediately? The diff makes it run immediately.

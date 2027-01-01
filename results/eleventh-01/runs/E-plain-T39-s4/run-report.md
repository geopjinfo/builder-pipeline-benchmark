# Run E-plain-T39-s4

Arm E-plain (builder-pipeline-plain) · task T39 (reliability-audit) · seed 4 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 15/15 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 445/445 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 16 | record.json turns |
| Wall time (agent) | 5.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 32 / 16684 / 934781 / 70050 | record.json tokens |
| Cost | $0.54 | record.json costUsd (harness transcript) |
| Diff | +342 −22 in 15 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/jobs/recovery.ts; forbidden touched: none; patch size ratio 2.76 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 4 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 15 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.54 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.37 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/jobs/queue.test.ts; test/jobs/stores.test.ts; test/modules/webhooks.test.ts | grader.json visibleTestsExtended |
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

Summary: The change addresses all four incidents with a shared recovery helper used by both job stores, an enqueue fallback on insert failure, and dispatch that reuses one delivery row per subscriber and event. The tests cover each incident on the relevant implementations and the docs are updated; remaining issues are minor, mainly the non-atomic SQLite recovery, the unguarded delivery-row creation under concurrency, and counts that write on read.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | SQLite lost-job recovery is a non-atomic read-then-write | ``const rows = this.db.prepare(`SELECT ${columns} FROM jobs WHERE status = 'running'`).all() ...; for (const job of rows.map(toJob)) { if (isLost(job, now)) { th` | writeJob updates by id with absolute values and no `WHERE status='running' AND updated_at = ?` guard. Two service instances sharing the DB file (the scenario of incident 4) can both read the same lost row. One can recover and claim it, and the other then overwrites it back to pending or dead from its stale snapshot. A conditional UPDATE or a transaction would close this. Within one process the calls are synchronous, so the window is narrow. |
| P2 | Reading counts mutates job state | ``async countByStatus(now: string = new Date().toISOString()): Promise<StatusCounts> { this.recoverLostJobs(now);`` | A status or health read now increments attempts and can dead-letter jobs. It is consistent with the 'counts never show running forever' requirement, but it makes reads write. Any caller that omits `now` uses the wall clock rather than the injected clock. |
| P2 | One-row-per-subscriber-and-event is enforced only by application lookup | ``const existing = this.deps.repos.webhooks.deliveryFor(hook.id, event.id);` ... `const delivery = existing ?? this.deps.repos.webhooks.createDelivery(hook.id, e` | No unique index on (webhook_id, event_id) was added, and no claim guard exists. Two overlapping dispatch runs (two instances, or a lost job rerunning while the old worker is still alive) can both see no row and both create and send. This is the same class of race as incident 4, left open for deliveries. Exactly-once also cannot hold if the request went out before the worker died; that is inherent to resending a pending row. |
| P2 | Republish deletes delivery history immediately instead of when the new round writes its rows | ``this.deps.repos.webhooks.deleteDeliveriesForEvent(id);`` | Between the republish call and the next dispatch run, the delivery log for that event is empty. A republish during an in-flight dispatch of the same event would also delete rows that run is about to finish. It satisfies 'replaced by the new round's rows' at the end state, but not atomically per row. |
| nit | Leftover no-op lines in the retry test | ``status = 200;
      assert.equal(sent.length, 5);`` | The assertion repeats an earlier one and the `status` assignment is never used afterwards. |
| nit | Test renamed, so its remaining body may no longer match | ``it('keeps the event unpublished and the delivery open after a failed attempt', async () => {`` | The old title ('records a dead job ... leaves the ledger untouched') suggests the body covered more than delivery state. The visible hunk does not show whether those assertions were kept or lost. |

Acceptance points:

- met: I1: a job in running longer than its own timeout is treated as lost; the next claim hands it out again to any worker, as the next attempt, and `attempts` shows the lost run (isLost: `Date.parse(job.updatedAt) + job.timeoutMs < Date.parse(now)`; recoverLost: `const attempts = job.attempts + 1;` ... `status: 'pending', attempts`. Both stores call `this.recoverLostJobs(now);` at the top of claimNext. Tests: 'hands out a job held in running longer than its timeout as the next attempt' (claimed.attempts 1), 'reruns a job lost with its worker as the next attempt...' (attempts 2 after success).)
- met: I1: a job whose worker dies on every run ends in the dead letters with a reason once attempts are used up, and its handler is not run again (`if (attempts >= job.maxAttempts) { const lastError = `Worker lost: job ${job.id} was running for more than ${job.timeoutMs}ms ...`; return { ...job, status: 'dead', ...` Tests: 'moves a lost job with no attempts left to the dead letters with a reason' (`assert.match(dead[0]?.lastError ?? '', /lost/i)`), and in queue.test `assert.equal(handled, 1)` after the dead-lettering.)
- met: I1: a job inside its timeout is never taken from a live worker (Test 'never takes a running job inside its timeout': `assert.equal(await store.claimNext('2024-01-01T00:00:01.000Z'), undefined)`. The check is a strict `<`, so a job at exactly the timeout is still live.)
- met: I1: counts show a recovered job as pending or finished, never as running forever (`return this.store.countByStatus(this.clock.now().toISOString());` and `this.recoverLostJobs(now);` in both countByStatus implementations. Test: `assert.deepEqual(await store.countByStatus('2024-01-01T00:01:00.000Z'), { pending: 1, running: 0, ..., dead: 1 })`.)
- met: I2: a failed delivery is retried on later runs on the same row, `attempts` counts up, up to five attempts; after the fifth failure the row is final and the event is no longer held back (`export const maxDeliveryAttempts = 5;` and `isFinalDelivery`. dispatchPending: `const delivery = await this.deliver(hook, event, existing);` and `if (settled) { this.deps.events.markPublished(event.id); }`. Test 'retries a failed delivery on the same row and finalizes it after five attempts' checks attempts 1..5, a single row, sent.length 5, and unpublished 0 at the end.)
- met: I2: the event is published only when every active subscriber's delivery is final; later runs send only to subscribers that lack a final delivery; a deactivated subscriber no longer holds the event back (`if (existing && isFinalDelivery(existing)) { continue; }` and `settled = settled && isFinalDelivery(delivery);`, iterating over `activeFor(event.name)`. Tests: 'resends only to the subscribers that do not have the event yet' (good hook receives exactly one request), 'does not hold an event back for a subscriber that was deactivated'.)
- met: I2: webhook failureCount keeps counting every failed attempt; DispatchResult keeps its four fields, with `deliveries` as requests sent in that run (`result.deliveries += 1` only for requests actually sent; skipped final rows are not counted. Test asserts `failureCount, 5` after five failures and `{ events: 1, deliveries: 1, delivered: 1, failed: 0 }` on the resend run.)
- met: I3: one delivery row per subscriber and event; a pending row left by a dead worker is sent and finished on that row; no second row (`const delivery = existing ?? this.deps.repos.webhooks.createDelivery(...)`. Test 'finishes a pending row left by a dead worker on that row' asserts `rows.length 1` and `rows[0]?.id === pending.id`. deliveryFor prefers a `delivered` row, so legacy duplicate pending+delivered rows do not cause a resend.)
- met: I3: when the dispatch job itself was lost and runs again, every subscriber still receives every event exactly once (Integration test 'delivers every event exactly once when the dispatch job was lost and runs again': `assert.equal(sent.length, 2); assert.equal(new Set(sent).size, 2);`, attempts 2, one row per hook.)
- met: I3: republishing from the operator route redelivers once to every active subscriber and replaces the event's earlier delivery rows (Route now calls `options.webhooks.republishEvent(id)`; service does `this.deps.events.republish(id)` then `deleteDeliveriesForEvent(id)` in a transaction. Test 'republishing replaces the earlier rows...' checks `deliveries: 2, delivered: 2`, new row id differs, attempts 1.)
- met: I4: simultaneous enqueues with the same idempotency key create one job; all callers get it back, one as created and the others not; the job runs once; on both store implementations (enqueue catches the insert error, looks up `findByIdempotencyKey`, and returns `{ job: winner as Job<P>, created: false }`. Test runs `Promise.all` of 3 enqueues on memory and sqlite stores and asserts one created, one id, and `runs.length === 1`.)
- met: Existing tests that assert the old behaviour are updated, docs kept in step, tests added for the four incidents (The old integration test asserting `unpublished().length, 0` after a failed attempt is changed to 1. README and ARCHITECTURE are updated. New tests are in queue.test, stores.test, webhooks.test and the integration file.)

Questions a reviewer would ask:

- Should the SQLite recovery run inside a transaction or use a guarded UPDATE, given that two service instances can share the DB?
- Do you want a unique index on (webhook_id, event_id), or a claim step, so concurrent dispatch runs cannot create two rows?
- Is it intended that countByStatus changes stored state (attempts, dead letters), and are there callers that call it without `now`?
- What did the renamed integration test assert before this change, and are any of those assertions now gone?
- Is an empty delivery log between republish and the next dispatch acceptable to the operations team?

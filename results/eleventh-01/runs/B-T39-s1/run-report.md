# Run B-T39-s1

Arm B (plain) · task T39 (reliability-audit) · seed 1 · manifest db8ea492df448594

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
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 15 | record.json turns |
| Wall time (agent) | 6.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 30 / 17348 / 824051 / 67166 | record.json tokens |
| Cost | $0.52 | record.json costUsd (harness transcript) |
| Diff | +368 −16 in 14 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/jobs/lost.ts; forbidden touched: none; patch size ratio 2.91 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 3 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 14 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.52 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.34 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/jobs/queue.test.ts; test/jobs/stores.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Recover lost jobs, retry failed webhook deliveries, dedupe concurrent enqueues | record.json agentCommits |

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

Summary: The change closes all four incidents with a shared lost-job helper used by both stores, an idempotency catch-and-refetch in enqueue, and a row-reusing dispatch loop with five-attempt finality. The new tests cover each stated behaviour on both stores. The remaining gaps are minor: row uniqueness is not enforced in the schema, there is no fencing against a late or zombie worker, republish during an in-flight delivery is unguarded, and the lost-job and dispatch recovery are not tested together.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | One-row-per-event is enforced only by application logic, not by the schema | ``const existing = this.deps.repos.webhooks.findDelivery(hook.id, event.id); ... existing ?? this.deps.repos.webhooks.createDelivery(hook.id, event.id, event.nam` | The in-process `inFlight` set stops two overlapping runs in one process from sending the same row twice. Two service instances (the same situation incident 4 describes for schedulers) can both find no row and each create one, which recreates the duplicate from incident 3. A unique index on (webhook_id, event_id) would close this, but the diff adds no migration. findDelivery's 'delivered wins over older duplicate' ordering also treats duplicates as expected. |
| P2 | A live worker at its timeout boundary, or a zombie worker, can race the recovery | ``Date.parse(now) - Date.parse(job.updatedAt) > job.timeoutMs`` | A live worker's own timeout fires at about timeoutMs, and the lost threshold is the same value. A claim just past the threshold can take a job whose worker is still about to record its failure or success. Completion writes are not guarded against a changed attempt or updated_at, so a late worker can overwrite the reclaimed run's state. The task says a job inside its timeout is never taken, which holds literally, but there is no grace margin and no fencing. |
| P2 | Republish during an in-flight delivery is not handled | ``this.deps.repos.webhooks.deleteDeliveriesForEvent(eventId);` alongside `this.inFlight.add(delivery.id)`` | If an event is republished while one of its deliveries is awaiting the transport, the row is deleted and finishDelivery then updates a missing row. The new round could also send to the same endpoint right after. The window is narrow, and the diff neither guards nor tests it. |
| P2 | Missing end-to-end test for incident 3's combined case, and no observability on recovery | **unanchored** | Lost-job recovery and delivery resumption are tested separately, but no test makes `webhooks.dispatch` the lost job and runs it again through the queue. Recovering or dead-lettering a lost job also emits no log line or metric (`recoverLost` is silent), which makes the incident hard to spot in operations. |
| nit | Over-long line in architecture doc | ``run; enqueues with the same key at the same moment create one job and every caller gets it back. Handlers call services with the actor ...`` | The sentence was appended to an existing wrapped paragraph and breaks the wrapping. |

Acceptance points:

- met: I1: a job running longer than its own timeout is handed out again by the next claim, to any worker, as the next attempt; attempts shows the lost run (isLost: `job.status === 'running' && job.timeoutMs > 0 && Date.parse(now) - Date.parse(job.updatedAt) > job.timeoutMs`; recoverLost: `const attempts = job.attempts + 1`; both stores call claimLost at the top of claimNext. Tests: 'hands a job past its timeout to the next claim as the next attempt' (both stores), 'runs a job lost with its worker again as the next attempt' (attempts 2).)
- met: I1: a job whose worker dies on every run ends in dead letters with a reason once attempts are used up, and its handler is not run again (recoverLost: `if (attempts >= job.maxAttempts) { return { ...job, status: 'dead', attempts, lastError, ... finishedAt: now }`; lastError is 'Worker lost: ...'. Tests: 'dead-letters a job whose worker dies on every run without running the handler again' (runs === 0), 'moves a job to the dead letters when its last attempt was the lost one'.)
- met: I1: a job inside its timeout is never taken from a live worker; counts never show a recovered job as running forever (Test 'keeps a running job inside its timeout away from other workers'; the sqlite claim guards with `WHERE id = ? AND status = 'running' AND updated_at = ?`; the queue test asserts `(await queue.counts()).running === 0` after the drain.)
- met: I2: a failed delivery is retried on later runs on the same row, attempts counting up, until five attempts; the row is then final and the event no longer held back (`isFinal`: `delivery.status === 'failed' && delivery.attempts >= maxDeliveryAttempts`; dispatch reuses `existing ?? createDelivery(...)`. Test 'retries a failed delivery on the same row until it was attempted five times' (one row, attempts 5, sentTo(bad) === 5, failureCount 5).)
- met: I2: the event is published only when every active subscriber's delivery is final; later runs send only to subscribers lacking it; a deactivated subscriber no longer holds the event; result fields and failure count keep their meaning (`settled = settled && isFinal(delivery)` and `if (settled) { this.deps.events.markPublished(event.id); }`; `activeFor` excludes deactivated hooks. Tests: 'publishes the event once the endpoint recovers and never resends...', 'stops waiting for a subscriber that was deactivated'. The existing integration test was updated to `unpublished().length, 1`.)
- met: I3: one delivery row per subscriber per event; a pending row left by a dead worker is sent and finished on that row, no second row (findDelivery returns the existing row, which is passed to `deliver(hook, event, existing ?? ...)`. Test 'finishes a pending row left by a dead worker instead of writing a second one' asserts `[[pending.id, 'delivered']]`.)
- met: I3: after the dispatch job itself was lost and reruns, every subscriber still gets every event exactly once (Test 'sends a run that was lost halfway only to the subscribers that do not have the event' covers the dispatch side. No test links the lost-job recovery to a dispatch rerun, but the two mechanisms compose.)
- met: I3: republish from the operator route re-delivers to every active subscriber once and replaces the earlier rows (WebhookService.republish: `transaction(... events.republish(eventId); deleteDeliveriesForEvent(eventId))`; the route now calls `options.webhooks.republish(id)`. Test 'delivers a republished event once to every active subscriber and replaces the old rows'.)
- met: I4: concurrent enqueues with the same key create one job; every caller gets it back, one as created, the others not; the job runs once; both stores (queue.ts: `catch (error) { const existing = ... findByIdempotencyKey(...); if (!existing) throw error; ... return { job: existing, created: false }; }`. Test 'creates one job when the same key is enqueued at once' runs over both stores: exactly one `created`, one id, pending 1.)
- met: Existing tests updated only where they asserted old behaviour; docs kept in step; tests added for all four incidents (Only one existing assertion changed (`unpublished().length` 0 -> 1). README and ARCHITECTURE.md updated. New tests: stores.test.ts, queue.test.ts, webhook-retries.test.ts.)

Questions a reviewer would ask:

- Should a job with timeoutMs of 0 or less never be recovered as lost? `isLost` requires `timeoutMs > 0`, so such a job would stay running forever after a worker death.
- Would you add a unique index on webhook_deliveries(webhook_id, event_id) so that two service instances cannot create two rows?
- Is a grace margin or an attempt fence on completion wanted, so a worker that wakes up after its job was reclaimed cannot overwrite the new run?
- What happens if an event is republished while one of its deliveries is in flight?
- Held-back events still occupy the `limit` slots of `unpublished(limit)` for up to five runs. Is that acceptable when many events are held back by a down endpoint?

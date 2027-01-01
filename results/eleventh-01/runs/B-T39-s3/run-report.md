# Run B-T39-s3

Arm B (plain) · task T39 (reliability-audit) · seed 3 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 15/15 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 440/440 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 14 | record.json turns |
| Wall time (agent) | 3.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 26 / 14768 / 649409 / 61512 | record.json tokens |
| Cost | $0.46 | record.json costUsd (harness transcript) |
| Diff | +309 −17 in 13 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/api/openapi/document.ts; forbidden touched: none; patch size ratio 2.47 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 3 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 13 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.46 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.29 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/webhooks.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Recover lost jobs, retry webhook deliveries on one row, dedupe concurrent enqueues | record.json agentCommits |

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

Summary: The change covers all four incidents on both job stores. Recovery counts lost runs as attempts, deliveries are retried and finished on their own rows with a five-attempt cap, republish is transactional, and concurrent enqueues are deduplicated. The remaining issues are minor: row uniqueness is not enforced by the database, there is no guard for overlapping dispatch runs, recovered jobs get no backoff, and no test combines a lost dispatch job with dispatch.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | One-row-per-event relies on code order, not a constraint | `const existing = this.deps.repos.webhooks.deliveryFor(hook.id, event.id);
        if (existing && isFinalDelivery(existing)) {
          continue;
        }
   ` | No unique index on (webhook_id, event_id) is added. Two service instances can both see no row and both insert one, or both pick up the same open `pending` row and send it twice. `deliveryFor`'s fallback `rows.find(isFinalDelivery) ?? rows[0]` also silently tolerates duplicate rows instead of preventing them. Within one process the check and insert are synchronous, so the tests pass. |
| P2 | A pending row from a live in-flight run is resent | **unanchored** | The code cannot tell a `pending` row left by a dead worker from one a live concurrent run is sending right now, so overlapping runs can send the same event twice. The task says 'exactly once' for the lost-worker case only, but nothing guards the overlap, and no test covers two overlapping dispatch runs. |
| P2 | Recovered job gets no backoff and recovery runs on every poll and every counts() call | `return { ...job, status: 'pending', attempts, lastError: lostRunMessage, updatedAt: now };` | `runAt` is left unchanged, so a job that repeatedly kills its worker is re-claimed immediately instead of with the exponential backoff used for ordinary failures. `SqliteJobStore.recoverLost` also loads every running row with `timeout_ms > 0` on each `claimNext` and each `counts()`, and `counts()` now writes on a read path. |
| P2 | Held-back events can crowd the dispatch window | `const events = this.deps.events.unpublished(limit);` | Events with open deliveries now stay unpublished for up to five runs. If `unpublished(limit)` returns the oldest first, more than `limit` such events can delay newer events. This is bounded by the five-attempt cap, but nothing in the change or tests addresses it. |
| nit | Missing end-to-end test for the lost dispatch job | **unanchored** | The task names the case where the dispatch job itself was lost and then reruns, but no test combines job recovery with webhook dispatch. The two halves are tested separately. |
| nit | Overlong doc line | `the same idempotency key, even at the same moment, create one job and return it to every caller. Handlers call services with the actor `{ kind: 'job', id: '<typ` | A sentence was appended to an already wrapped paragraph and the line runs well past the file's wrap width. |

Acceptance points:

- met: Incident 1: a job in `running` longer than its own timeout is handed out again by the next claim, as the next attempt, and `attempts` shows the lost run (`isLost`: `job.timeoutMs > 0 && new Date(job.updatedAt).getTime() + job.timeoutMs < new Date(now).getTime()`; both stores call `await this.recoverLost(now)` at the start of `claimNext`; `recoverJob` sets `attempts = job.attempts + 1`. Test 'hands a job held past its timeout to the next claim as the next attempt' checks `runs == [2]` and `stored.attempts == 2`, on both stores.)
- met: Incident 1: a job whose worker dies on every run ends in the dead letters with a reason once attempts are used up, and its handler is not run again (`if (attempts >= job.maxAttempts) { return { ...job, status: 'dead', attempts, lastError: lostRunMessage, ...` Test 'dead-letters a job whose worker dies on every run without running it again' checks `runs == 0`, status `dead`, `attempts == 3`, `lastError` set, and one dead letter.)
- met: Incident 1: a job inside its timeout is never taken from a live worker, and counts never show a recovered job as running forever (The comparison is strict `<`; test 'never takes a job from a worker inside its timeout' advances exactly 1000 ms and still sees `running: 1`. `counts()` now calls `this.store.recoverLost(...)` first, and the recovery test checks `{ pending: 1, running: 0, ... }`.)
- met: Incident 2: a failed delivery is retried on the same row, with `attempts` counting up, until it has been attempted five times; after that the row is final and the event is released (`isFinalDelivery`: `delivery.status === 'delivered' || delivery.attempts >= maxDeliveryAttempts`; `deliver(hook, event, existing)` reuses `existing`. Test 'retries a failed delivery on the same row until the fifth failure' checks `[['failed', 5]]` and `failureCount == 5`.)
- met: Incident 2: an event is marked published only when every active subscriber's delivery is final; later runs send only to subscribers lacking a final delivery; deactivated subscribers no longer hold the event back (`if (existing && isFinalDelivery(existing)) { continue; }`, `open ||= !isFinalDelivery(delivery);`, `if (!open) { this.deps.events.markPublished(event.id); }`; `activeFor` is the only iteration set. Tests: 'delivers to a recovered endpoint on a later run...' and 'does not hold an event back for a subscriber that was deactivated'.)
- met: Incident 2: the dispatch result keeps its four fields, with `deliveries` counting requests sent in the run (`result.deliveries += 1` only after a `deliver` call, and skipped final rows are not counted. Test asserts `{ events: 1, deliveries: 1, delivered: 0, failed: 1 }` on retry runs.)
- met: Incident 3: one delivery row per subscriber and event; a `pending` row left by a dead worker is sent and finished on that row, with no second row (`deliveryFor` returns a final row, else the oldest open one, and `deliver` uses `existing ?? createDelivery(...)`. Test 'finishes a pending row left by a dead worker on that row' checks `[['delivered', 1]]`.)
- met: Incident 3: republishing from the operator route delivers again to every active subscriber once and replaces the event's earlier delivery rows (The route now calls `options.webhooks.republish(id)`, which runs `events.republish` and `deleteDeliveriesForEvent` in a `transaction`. Test 'republishes an event to every active subscriber once and replaces its earlier rows' checks one row, a new id, and `attempts == 1`.)
- met: Incident 3: when the dispatch job itself was lost and runs again, every subscriber still receives every event exactly once (This follows from the incident 1 recovery plus the reuse of existing rows and skipping of final ones. No test combines a lost dispatch job with dispatch.)
- met: Incident 4: concurrent enqueues with one idempotency key create one job, return it to every caller (one created, the rest not), and the job runs once, on both stores (The `try { await this.store.insert(job); } catch (error) { const existing = ... findByIdempotencyKey ...; return { job: existing, created: false }; }` handling; the memory store's check is now synchronous (`this.findKey`). Test 'create one job for one idempotency key and return it to every caller' runs on both stores and checks one `created`, one id, and `runs == 1`.)
- met: Existing tests that assert the old behaviour are updated, documentation is kept in step, and tests are added for the four incidents (The integration test now asserts `attempts == 1` and `unpublished().length == 1`. ARCHITECTURE.md and the OpenAPI republish summary are updated. New files: test/jobs/recovery.test.ts and a 'retries and exactly-once delivery' block in test/modules/webhooks.test.ts.)

Questions a reviewer would ask:

- Can two service instances run `webhooks.dispatch` at the same time? If so, how is a `pending` row owned by a live run kept from being resent, and should (webhook_id, event_id) get a unique index?
- Should a recovered lost job wait out a backoff before the next attempt, as a handler failure does, or is immediate reclaim intended?
- Does `unpublished(limit)` order by age, and can events held back for retries starve newer events when the backlog exceeds `limit`?
- Does anything other than the operator route still call `EventOutbox.republish` directly, bypassing the delivery-row cleanup?
- Is the `catch` in `enqueue` meant to cover only the unique-key conflict? It currently turns any insert error into 'not created' when a job with that key exists.

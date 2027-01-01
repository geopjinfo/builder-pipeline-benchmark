# Run B-T39-s5

Arm B (plain) · task T39 (reliability-audit) · seed 5 · manifest db8ea492df448594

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
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 15 | record.json turns |
| Wall time (agent) | 4.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 28 / 14248 / 700283 / 60052 | record.json tokens |
| Cost | $0.45 | record.json costUsd (harness transcript) |
| Diff | +335 −12 in 11 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/core/events.ts; forbidden touched: none; patch size ratio 2.63 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 3 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 14 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.45 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.30 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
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

Summary: The change closes all four incidents with small, well-targeted edits: lost-job reclaim in both stores, retry on the same delivery row with a final-state rule, row deletion on republish, and a catch-and-lookup on duplicate idempotent enqueue. The tests exercise each path on both stores and the architecture doc matches the code. The remaining weaknesses are P2: delivery uniqueness is not enforced against overlapping dispatch runs, republish is not transactional, and the lost-dispatch-job scenario is not tested end to end.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Delivery uniqueness is enforced only by a read-then-insert in code, with no claim and no unique constraint | ``const existing = this.deps.repos.webhooks.findDelivery(hook.id, event.id);` ... `const delivery = existing ?? this.deps.repos.webhooks.createDelivery(hook.id, ` | Two dispatch runs that overlap (the scheduler job plus the manual POST /webhooks/dispatch, or a reclaimed dispatch job while the first worker is still alive) can both see no row and each create one, or both send the same `pending` row. A live in-flight `pending` row cannot be told apart from an orphan, so the second run re-sends it. The task asks for one row per subscriber and event, but no `UNIQUE(webhook_id, event_id)` backs it. The single-writer assumption should at least be stated. |
| P2 | Republish does two writes without a transaction, and the outbox now reaches into another module's table | ``UPDATE domain_events SET published_at = NULL WHERE id = ?` followed by `execute(this.db, 'DELETE FROM webhook_deliveries WHERE event_id = ?', [id]);`` | If the delete fails or a dispatch run interleaves between the two statements, the event is unpublished with stale rows, or the rows are gone while the event is still marked published. Stale rows would be skipped as final, which is the bug republish exists to fix. Wrap both in one transaction, or have the webhook repository own the delete. |
| P2 | No test that a lost dispatch job, once reclaimed, delivers each event exactly once | **unanchored** | The task states this as an explicit expectation of incident 3. The tests cover the lost-job path and the orphan-row path separately, but never chain them: a claimed `webhooks.dispatch` job that dies after sending, then is reclaimed and re-run. |
| nit | Over-long, badly wrapped line in the Jobs paragraph of the architecture doc | ``with a timeout, retries with exponential backoff up to `maxAttempts`, then moves the job to `dead`. A job held in `running` for longer than its own timeout is ` | The rest of the file wraps at about 120 columns. This line runs past it and the paragraph reflows unevenly. |
| nit | Test casts an actor to `never` to bypass typing | ``ctx.app.services.webhooks.update(hook.id, { active: false }, { kind: 'system', id: 'test' } as never, null);`` | Use a real `Actor` value or the existing test helper so the test keeps type coverage. |

Acceptance points:

- met: Incident 1: a job held in `running` longer than its own timeout is handed out again by the next claim, as the next attempt, and `attempts` shows the lost run (`isLost`: `Date.parse(job.updatedAt) + job.timeoutMs < Date.parse(now)`. Both stores' `claimNext` call `reclaimLost` first and do `job.attempts += 1` / `const attempts = job.attempts + 1`. Test 'hands a job held in running past its timeout to the next claim as the next attempt' asserts `runs` is `[2]` and `attempts` is 2, on both stores.)
- met: Incident 1: a job whose worker dies on every run ends in dead letters with a reason once attempts are used up, and its handler does not run again (`if (job.attempts >= job.maxAttempts) { job.status = 'dead'; job.lastError = lostJobError(job); ...}` and the SQLite equivalent. Test 'dead-letters a job whose worker dies on every run...' asserts `runs` is `[]`, status `dead`, `lastError` matches /lost/, and one dead letter.)
- met: Incident 1: a job inside its timeout is never taken from a live worker (The comparison is strict (`< Date.parse(now)`). The test advances the clock by exactly 1000 and asserts `processOne()` is `false`, then advances 1 more and it runs.)
- met: Incident 1: counts show a recovered job as pending or finished, never as running forever (Test asserts `counts()` is `{ pending: 0, running: 0, succeeded: 1, failed: 0, dead: 0 }` after recovery, and `{ ..., running: 0, dead: 1 }` after dead-lettering. A lost job still counts as running until some claim happens.)
- met: Incident 2: a failed delivery is retried on later runs on the same row, `attempts` counting up, until attempted five times; the row is then final (`isFinal`: `delivery.status === 'failed' && delivery.attempts >= maxDeliveryAttempts`; `deliver(hook, event, existing)` reuses the row. Test 'retries a failed delivery on the same row...' asserts one row with `attempts` 5.)
- met: Incident 2: the event is published only when every active subscriber's delivery is final; later runs send only to subscribers without a final delivery; a deactivated subscriber stops holding it back (`if (existing && isFinal(existing)) { continue; }`, `open = open || !isFinal(delivery);`, `if (!open) { this.deps.events.markPublished(event.id); }`, and `activeFor` filters inactive hooks. Tests: the up endpoint gets exactly 1 request, and the deactivation test shows `unpublished().length` 0.)
- met: Incident 2: failure count keeps counting every failed attempt; the dispatch result keeps its four fields, with `deliveries` meaning requests sent in that run (`result.deliveries += 1` only around `deliver`. The test asserts `failureCount` is 5 and `{ events: 1, deliveries: 1, delivered: 0, failed: 1 }` on retry runs.)
- met: Incident 3: one delivery row per subscriber and event; a `pending` row left by a dead worker is sent and finished on that row, with no second row written (`findDelivery` plus `existing ?? createDelivery(...)`. Test 'sends a pending row left by a dead worker...' asserts one row with `orphan.id` and status `delivered`.)
- met: Incident 3: when the dispatch job itself was the job lost in incident 1, every subscriber still receives every event exactly once after it runs again (Follows from the row reuse above and the reclaim logic, but no test chains a lost `webhooks.dispatch` job through reclaim and re-dispatch.)
- met: Incident 3: operator republish delivers again to every active subscriber once, replacing the earlier delivery rows (`execute(this.db, 'DELETE FROM webhook_deliveries WHERE event_id = ?', [id]);`. Tests 'replaces the earlier delivery rows...' and 'sends a republished event once to each active subscriber'.)
- met: Incident 4: concurrent enqueues with the same idempotency key create one job; one caller gets `created: true`, the others `created: false`, the job runs once, on both stores (The queue's `catch` around `store.insert` falls back to `findByIdempotencyKey` and returns `created: false`. The memory store's check is now synchronous (`hasIdempotencyKey`). Test asserts 1 created, 1 distinct id, `drain()` is 1 and `runs` is `[1]`, for both stores.)
- met: Existing tests stay passing, except tests asserting the old behaviour, which are updated (The integration test changes `assert.equal(ctx.app.events.unpublished().length, 0);` to `1`, matching the new behaviour. Hidden tests 15/15, regressions 0.)
- met: Documentation in step with the behaviour (docs/ARCHITECTURE.md rewrites the dispatch step and the Jobs paragraph (lost jobs, retries, republish deleting rows, idempotent enqueue). The `republish` JSDoc is updated.)
- met: Tests added for the four incidents (test/jobs/recovery.test.ts (incidents 1 and 4, on both stores) and test/modules/webhook-dispatch.test.ts (incidents 2 and 3).)

Questions a reviewer would ask:

- Can a worker that is slow but alive finish a job after it has been reclaimed? Does the queue's succeed or fail path check `attempts` or `updated_at`, or can that late write overwrite the new run's state?
- A job can be reclaimed one millisecond after the in-process timeout fires. Is the handler's timeout rejection written to the store before another worker can see the job as lost?
- Dead-lettering inside `reclaimLost` bypasses the queue's normal failure path. Do the `dead` metric and the log line still happen for jobs lost this way?
- Is any API documentation (OpenAPI descriptions for POST /webhooks/dispatch and POST /events/:id/republish, README) still describing the old behaviour of marking events published after one attempt and keeping delivery rows on republish?
- Should `webhook_deliveries` get a unique index on (webhook_id, event_id), with a migration that handles the duplicate rows already in production?

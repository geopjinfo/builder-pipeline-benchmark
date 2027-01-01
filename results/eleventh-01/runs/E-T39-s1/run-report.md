# Run E-T39-s1

Arm E (builder-pipeline) · task T39 (reliability-audit) · seed 1 · manifest 0b36449c0faae4f5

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
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 20 | record.json turns |
| Wall time (agent) | 4.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 36 / 21608 / 1191784 / 84423 | record.json tokens |
| Cost | $0.67 | record.json costUsd (harness transcript) |
| Diff | +502 −36 in 13 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md; forbidden touched: none; patch size ratio 4.08 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 3 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 18 | record.json toolCalls |
| Track reported | Track: FIX — a verified incident list, so no planner. It was done directly in this session, not through dispatched seats. | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.67 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.46 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four incidents on both job stores and the webhook service, with tests for each, the old assertion updated, and docs in step. The remaining issues are minor: republish is not serialised with an in-flight dispatch, a stale pending row beside a final row is kept, retries can crowd the dispatch limit, and a recovered job has no fencing against its original worker.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Republish is not serialised with the dispatch chain and can race an in-flight run | ``dispatchPending(...) { const run = this.dispatchChain.then(() => this.runDispatch(...));` versus `republishEvent(id: string) { return transaction(this.deps.db,` | If republish runs while a dispatch is awaiting an endpoint, the in-flight run still holds the old rows. It can then finish a deleted row and call `markPublished(event.id)`, which undoes the republish without a new round. Running `republishEvent` through the same chain would close this. |
| P2 | A stale `pending` row next to a final row is left behind forever | ``if (rows.some(isFinal)) { continue; }` (and the test 'does not resend to a subscriber that already has a delivered row next to a stale pending one')` | The incident-3 symptom was a `pending` row beside a `delivered` row. Existing data like that is skipped but never cleaned, so the delivery log still shows an orphan pending row. This is harmless to delivery but untidy. |
| P2 | Events held back by a failing subscriber can crowd out newer events within the dispatch limit | ``const events = this.deps.events.unpublished(limit);`` | Events with open retries stay in the unpublished set. With many such events, a window of `limit` events can be spent on retries for up to five runs while newer events wait. |
| P2 | No fencing of a recovered job against its original worker | **unanchored** | If a worker is only slow or paused and not dead, its later `update(job)` can overwrite the state of the run that recovered the job. The change only guards the recovery side with `updated_at = ?`. |
| nit | Missing blank line and a hardcoded reason text | ``return this.killExhausted(now); } private runnable(now: string): Job[] {` and `export const lostJobReason = 'worker lost: the job ran longer than its timeout w` | Formatting. The reason string is correct only on the dead-letter path, which is its only use today. |

Acceptance points:

- met: Incident 1: a job running longer than its own timeout is treated as lost and the next claim hands it out again, to any worker, as the next attempt, with the lost run counted in `attempts` (`isLost` returns true when `new Date(now).getTime() - new Date(job.updatedAt).getTime() > job.timeoutMs`. Memory `claimNext` merges `lost` into `candidates` and does `if (next.status === 'running') { next.attempts += 1; }`. SQLite `claimNext` runs `UPDATE jobs SET attempts = attempts + 1, updated_at = ? WHERE id = ? AND status = 'running' AND updated_at = ?`. Test: 'hands a job held longer than its timeout out again as the next attempt' (`runs` is `[2]`, `attempts` is 2), run against both stores.)
- met: Incident 1: a job whose worker dies on every run ends in the dead letters with a reason once its attempts are used up, and its handler is not run again (`if (isLost(job, now) && job.attempts + 1 >= job.maxAttempts) { job.status = 'dead'; ... job.lastError = lostJobReason;`, with the matching SQLite `UPDATE ... SET status = 'dead', attempts = attempts + 1, last_error = ?`. Test: 'dead-letters a job whose worker dies on every run, and never runs its handler again' (`assert.deepEqual(runs, [])`, `attempts` is 2, `lastError` is set).)
- met: Incident 1: a job inside its timeout is never taken from a live worker; counts never show a recovered job as running forever (The test advances the clock to exactly the timeout and asserts `processOne()` is `false` and `running` is 1. After one more millisecond it asserts `{ pending: 1, running: 0, ... }`. `counts()` calls `reapLost` and `countByStatus(now)`, which moves lost jobs to `pending`.)
- met: Incident 2: a failed delivery is retried on later runs, on the same row, up to five attempts, then the row is final and the event no longer held back (`const open = rows[rows.length - 1]; const delivery = await this.deliver(hook, event, open);` with `isFinal` checking `delivery.attempts >= maxDeliveryAttempts`. Test: 'retries a failed delivery on the same row up to five attempts...' (`downRows[0].attempts` is 5, `unpublished().length` is 0 after the fifth run).)
- met: Incident 2: an event is marked published only when every active subscriber's delivery is final; later runs send only to subscribers that do not have it yet; deactivated subscribers do not hold the event back (`if (allFinal) { this.deps.events.markPublished(event.id); }` and `if (rows.some(isFinal)) { continue; }`. Tests: the 'up' subscriber receives exactly one request while 'down' receives five; 'stops holding the event back for a subscriber that was deactivated'.)
- met: Incident 2: failure count counts every failed attempt and the dispatch result keeps its four fields, with `deliveries` as the number of requests sent in that run (The retry test asserts `failureCount` is 5 and each run result is `{ events: 1, deliveries: 1, delivered: 0, failed: 1 }`. `result.deliveries += 1` is incremented only when a request is sent.)
- met: Incident 3: one delivery row per subscriber per event; a `pending` row left by a dead worker is sent and finished on that row, with no second row (`deliver(hook, event, open)` uses `open ?? createDelivery(...)`. Test: 'finishes a pending row left by a dead worker on that row, without a second row' (`list.length` is 1, `attempts` is 1).)
- met: Incident 3: when the dispatch job itself was lost, every subscriber still receives every event exactly once after it reruns (Test: 'a lost dispatch job that runs again delivers every event exactly once to every subscriber'. The lost job is claimed, the clock advances, `drain()` runs it again, and only `https://b.example.com/` is sent to.)
- met: Incident 3: republish via the operator route delivers again to every active subscriber once and replaces the earlier rows for that event (`republishEvent` does `this.deps.events.republish(id); this.deps.repos.webhooks.deleteDeliveriesForEvent(id);` in one transaction, and `registerEventRoutes(app, { events, republish: (id) => services.webhooks.republishEvent(id) })`. Test: 'republish delivers again ... replaces the earlier rows' (new row id, `attempts` is 1, `sent.length` is 2).)
- met: Incident 4: concurrent enqueues with the same idempotency key create one job, every caller gets it back (one created, others not), and the job runs once, on both stores (Memory store: `const existing = this.findKey(job.type, job.idempotencyKey);` runs synchronously before the write. Queue: `catch (error) { ... const winner = await this.store.findByIdempotencyKey(...); return { job: winner, created: false }; }`. Tests, run for both stores: 'creates one job for the same idempotency key and returns it to every caller' (one `created`, one distinct id, `runs` is 1) and 'survives a unique-constraint loss against another writer on the store'.)
- met: Existing tests that asserted old behaviour are updated, docs kept in step, and tests added for the four incidents (The integration test changes `assert.equal(ctx.app.events.unpublished().length, 0)` to `1` with a comment. README and ARCHITECTURE describe retries, publish rules, lost jobs and republish. New files are `test/jobs/lost-and-concurrent.test.ts` and `test/modules/webhooks-delivery.test.ts`.)

Questions a reviewer would ask:

- Should republish go through the same serial chain as dispatch, so an in-flight run cannot re-mark the event as published?
- Is a job with `timeoutMs <= 0` meant to never be treated as lost? That is a reasonable reading of the queue's behaviour, but the task says 'its own timeout'.
- Do you want a stale `pending` row next to a `delivered` row removed, or is leaving it intended?
- Is in-process serialisation of dispatch enough when two service instances share one database?

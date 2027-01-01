# Run E-T39-s2

Arm E (builder-pipeline) · task T39 (reliability-audit) · seed 2 · manifest 0b36449c0faae4f5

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
| Turns | 16 | record.json turns |
| Wall time (agent) | 3.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 30 / 17431 / 891497 / 76920 | record.json tokens |
| Cost | $0.57 | record.json costUsd (harness transcript) |
| Diff | +365 −27 in 13 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/api/openapi/document.ts, src/core/events.ts; forbidden touched: none; patch size ratio 2.97 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 3 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 14 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.57 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.38 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four incidents: lost-job recovery on claim in both stores, per-row retries with a final-state rule for publishing, one delivery row per subscriber and event with replacement on republish, and idempotent enqueue that catches the insert race. The tests cover each incident on the relevant stores, and the docs match the code. The remaining issues are minor: unguarded finish writes near the timeout boundary, a JS-side scan of running rows on each claim, and no end-to-end test of a lost dispatch job.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Recovery on every claim loads and parses all running rows | `const rows = this.db.prepare(`SELECT ${columns} FROM jobs WHERE status = 'running'`).all() as unknown as JobRow[];` | Every `claimNext` and every `countByStatus(now)` reads every running row into JS to test `isLost`. The set is normally small, but the claim is the hot path and the timeout comparison could be done in SQL. This is a performance note, not a correctness defect. |
| P2 | A live worker finishing at the timeout boundary can race a recovering claimer | `WHERE id = ? AND status = 'running' AND updated_at = ?` | The compare-and-swap protects two claimers from each other. The normal `update(job)` that a worker uses to finish or fail a job is not guarded the same way. A handler that hits its own timeout and reports failure at about `timeoutMs` can overwrite a job that another claimer just recovered, and the attempt could be counted twice. The window is narrow. |
| P2 | Counts adjust for lost jobs only when the caller passes `now` | `async countByStatus(now?: string): Promise<StatusCounts> {` | `JobQueue.counts()` passes it, but any other caller of `store.countByStatus()` still reports the lost job as running forever. Making the parameter optional makes that easy to miss. |
| nit | Ragged wrapping in the ARCHITECTURE.md Jobs paragraph | `with a timeout, retries with exponential backoff up to `maxAttempts`, then moves the job to `dead`. A job held in `running` for` | The inserted text leaves one overlong line and a trailing `Scheduler` fragment on its own line. |
| P2 | No test that a lost dispatch job gives exactly-once delivery end to end | **unanchored** | Incident 3's last sentence ties incidents 1 and 3 together. The tests check the pending row and job recovery separately. A test that kills a dispatch job after one subscriber was delivered, recovers it and checks each subscriber's request count would pin it. |

Acceptance points:

- met: Incident 1: a job held in `running` longer than its own timeout is treated as lost and handed out again by the next claim, to whichever worker asks, as the next attempt (the lost run counts in `attempts`) (`isLost`: `new Date(now).getTime() - new Date(job.updatedAt).getTime() > job.timeoutMs`; `recoverLost`: `const attempts = job.attempts + 1;` then `status: 'pending'`; `claimNext(now)` starts with `this.recoverLostJobs(now);` in both stores. Test 'hands a job lost in running out again as the next attempt' asserts `runs` equal to `[2]` and `done?.attempts` equal to 2.)
- met: Incident 1: a job whose worker dies on every run ends in the dead letters with a reason once its attempts are used up, and its handler is not run again (`if (attempts >= job.maxAttempts) { return { ...job, status: 'dead', attempts, lastError: workerLostMessage, ...` Test 'ends a job whose worker dies on every run in the dead letters, without running the handler again' asserts a `/Worker lost/` match, `attempts` equal to 2 and `runs` equal to 0.)
- met: Incident 1: a job inside its timeout is never taken from a live worker; counts show a recovered job as pending or finished, never as running forever (The `>` comparison in `isLost`. Test 'never takes a job from a worker still inside its timeout' advances the clock by exactly 1000 and the claim returns undefined. `counts()` now calls `this.store.countByStatus(this.clock.now().toISOString())`; the recovery test asserts `running` is 0 and `pending` is 1 after the timeout.)
- met: Incident 2: a failed delivery is retried on the following runs on the same row with `attempts` counting up, until attempted five times, after which the row is final (`maxDeliveryAttempts = 5`; `isFinal` is true for `delivered` or `failed` with `attempts >= maxDeliveryAttempts`; `const delivery = await this.deliver(hook, event, existing);` reuses the row. Test 'retries a failed delivery on the same row up to five attempts' expects `badRows[0].attempts` to be 5 and one row.)
- met: Incident 2: an event is marked published only when every active subscriber's delivery is final; later runs send only to subscribers that are not final; a deactivated subscriber no longer holds the event back (`if (isFinal(existing)) { continue; }`, `if (allFinal) { this.deps.events.markPublished(event.id); }`, iteration over `activeFor(event.name)`. Tests: the 'never resending to the others' check asserts one request to `good.url`, and 'no longer holds an event back for a subscriber that was deactivated'.)
- met: Incident 2: the webhook failure count keeps counting every failed attempt, and the dispatch result keeps its four fields, with `deliveries` being the number of requests sent in that run (`result.deliveries += 1` only for sent requests; skipped final rows are not counted. Test asserts `failureCount` equal to 5 and `{ events: 1, deliveries: 1, delivered: 0, failed: 1 }` on retry runs.)
- met: Incident 3: one delivery row per subscriber per event, and a `pending` row left by a dead worker is sent and finished on that row, with no second row (`findDelivery(hook.id, event.id)` and `existing ?? this.deps.repos.webhooks.createDelivery(...)`. Test 'finishes a pending row left by a dead worker on that row, with no second row' asserts one row, `delivered`, `attempts` equal to 1.)
- met: Incident 3: republish from the operator route delivers again to every active subscriber once, replacing the event's earlier delivery rows (`execute(this.db, 'DELETE FROM webhook_deliveries WHERE event_id = ?', [id]);` inside a `transaction`. Test 'republishes to every active subscriber once and replaces the earlier rows' asserts new row ids and `sent.length` equal to 4.)
- met: Incident 3: when the dispatch job itself was the lost job, once it runs again every subscriber still receives every event exactly once (This follows from the final/pending row logic plus job recovery, but no test chains a lost `webhooks.dispatch` job to the dispatch behaviour. The pending-row test covers the row half.)
- met: Incident 4: concurrent enqueues with the same idempotency key create one job; every caller gets it back, one as created and the others not; the job runs once; on both stores (The `catch (error)` around `this.store.insert(job)` re-reads `findByIdempotencyKey` and returns `{ job: winner as Job<P>, created: false }`. The memory store uses a synchronous `findKey` check. Test 'creates one job for concurrent enqueues with the same key' runs on both stores and asserts one created, one id, `runs` equal to 1.)
- met: Existing tests that asserted the old behaviour are updated; documentation is kept in step; tests added for the four incidents (`assert.equal(ctx.app.events.unpublished().length, 1);` replaces the old 0. README, ARCHITECTURE.md and the OpenAPI republish summary are updated and match the code. New test/jobs/recovery.test.ts and test/modules/webhook-retries.test.ts.)

Questions a reviewer would ask:

- Is the unique index on (type, idempotency_key) in the SQLite jobs table what raised the original crash, and does `insert` surface it as a thrown error on a second connection too, not only in the single in-memory test database?
- A recovered job keeps its old `runAt` and is claimable immediately, with no backoff. Is that intended for repeated worker deaths such as a poison job?
- If `republish` deletes delivery rows while a dispatch run holds one of them in flight, does `finishDelivery` on the missing row (returning undefined) break `deliver`?
- Can a live second dispatcher see a `pending` row written by a run that is still in flight and send it again? The spec says pending rows are resent, but a note on concurrent dispatchers would help.
- Do other callers of `store.countByStatus()`, such as health or metrics routes, need to pass `now`?

# Run E-plain-T39-s5

Arm E-plain (builder-pipeline-plain) · task T39 (reliability-audit) · seed 5 · manifest 1ee39306c0a9dca0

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
| Turns | 16 | record.json turns |
| Wall time (agent) | 4.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 30 / 15570 / 889314 / 69502 | record.json tokens |
| Cost | $0.52 | record.json costUsd (harness transcript) |
| Diff | +355 −26 in 12 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/core/events.ts; forbidden touched: none; patch size ratio 2.89 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 4 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 15 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.52 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.36 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/webhooks.test.ts | grader.json visibleTestsExtended |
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

Summary: The change closes all four incidents: lost-job recovery with attempt counting and dead-lettering on both stores, per-row delivery retries with five-attempt finality and release, row reuse plus republish replacement, and idempotent concurrent enqueue. Each has tests that exercise the new behaviour. Remaining concerns are minor: row uniqueness depends on check-then-insert with no constraint, `findDelivery` can pick a stale duplicate, and `countByStatus` only reclassifies lost jobs when given `now`.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | One delivery row per subscriber and event is enforced only by check-then-insert | `const existing = this.deps.repos.webhooks.findDelivery(hook.id, event.id);
… const delivery = existing ?? this.deps.repos.webhooks.createDelivery(hook.id, event` | There is no unique index on (webhook_id, event_id). Two dispatch runs overlapping, for example a recovered job running alongside a slow original, can both see no row and each write one. That reproduces incident 3 in a rarer form. The same repository's `createDelivery` could back the invariant with a constraint, as incident 4 did for jobs. |
| P2 | `findDelivery` returns the earliest row and ignores any later final row | `WHERE webhook_id = ? AND event_id = ? ORDER BY created_at, id LIMIT 1` | If duplicate rows already exist for an event that is still unpublished, such as a stale `pending` row next to a `delivered` one, the stale row is picked and the subscriber receives the event again. Preferring a final row, or cleaning up duplicates, would make the exactly-once claim hold for rows that were already written wrongly. |
| P2 | Lost-job reclassification only happens when a caller passes `now` | `async countByStatus(now?: string): Promise<StatusCounts> {` | Any caller of `store.countByStatus()` that does not pass `now`, such as a metrics or health path, still reports a lost job as running. The diff does not show whether such callers exist. |
| P2 | SQLite scans every running row in JS on each claim and each count | `const running = this.db.prepare(`SELECT ${columns} FROM jobs WHERE status = 'running'`).all()` | The lost test is a JS filter over all running rows, once per claim in `recoverLost` and once per `counts()` in `reclassifyLost`. This is cheap while few jobs run, but the same check could be a WHERE on `updated_at` and `timeout_ms`. |
| nit | Overlong doc line | `counts as an attempt), or moves it to `dead` with a reason when its attempts are used up. Handlers call services with the actor `{ kind: 'job', id: '<type>' }`.` | The paragraph is now much wider than its neighbours in ARCHITECTURE.md. |

Acceptance points:

- met: I1: a job held in `running` longer than its own timeout is handed out again by the next claim, to any worker, as the next attempt; the lost run counts and `attempts` shows it (`recoverLost` in memory.ts and sqlite.ts runs first in `claimNext` and does `attempts += 1`; `isLost`: `new Date(job.updatedAt).getTime() + job.timeoutMs < new Date(now).getTime()`. Test 'hands a lost job out again as the next attempt…' asserts `runs` is [2] and `attempts` is 2 on both stores. The tests simulate the kill with a raw `store.claimNext`, not with a worker that died inside the queue.)
- met: I1: a job whose worker dies on every run ends in the dead letters with a reason once attempts are used up, and its handler is not run again (`lostRunIsFinal`: `job.attempts + 1 >= job.maxAttempts` sets status `dead` with `lastError = lostRunError`. Test 'moves a job whose worker dies on every run to the dead letters without running it again' asserts `runs` is [], `attempts` is 3, and the error matches /Worker lost/.)
- met: I1: a job inside its timeout is never taken from a live worker (The comparison is a strict `<`. Test 'never takes a job from a live worker inside its timeout' advances exactly 1000 ms and gets `undefined` from the claim.)
- met: I1: counts show a recovered job as pending or finished, never as running (`counts[lostRunIsFinal(job) ? 'dead' : 'pending'] += 1` in `countByStatus(now)`, and `queue.counts()` passes `this.clock.now().toISOString()`. Test asserts `{ pending: 1, running: 0, … }`.)
- met: I2: a failed delivery is retried on later runs on the same row, `attempts` counting up to 5; after the fifth failure the row is final and the event is released (`isFinal`: `delivery.status === 'failed' && delivery.attempts >= maxDeliveryAttempts`; `deliver(hook, event, existing)` reuses the row. Test 'retries a failed delivery on the same row until the fifth failure…' checks rows.length is 1, attempts is 5 and unpublished is 0.)
- met: I2: an event is marked published only when every active subscriber's delivery is final; later runs send only to subscribers that lack it; a deactivated subscriber does not hold the event back (`settled = settled && isFinal(delivery)`; `if (settled) { this.deps.events.markPublished(event.id); }`; `if (existing && isFinal(existing)) { continue; }`. Tests 'sends later runs only to the subscribers that do not have the event yet' and 'publishes the event once the failing subscriber recovers or is deactivated'.)
- met: I2: the webhook failure count keeps counting every failed attempt; the dispatch result keeps its four fields, with `deliveries` being the requests sent (`result.deliveries += 1` happens only for sent requests. The test asserts `failureCount` is 5 and `{ events: 1, deliveries: 1, delivered: 0, failed: 1 }` on each run.)
- met: I3: one delivery row per subscriber and event; a `pending` row left by a dead worker is finished on that row; no second row is written (`findDelivery(hook.id, event.id)` is called before `createDelivery`. Test 'finishes a pending row left by a dead worker on that row' asserts rows.length is 1 and status `delivered`.)
- met: I3: a lost dispatch job, once run again, delivers every event exactly once (Integration test 'runs a lost dispatch job again and delivers every event exactly once' asserts `sent.length` is 1 and `attempts` is 2. It does not cover a run that was lost after some deliveries had already been made.)
- met: I3: republish from the operator route delivers to every active subscriber once and replaces the earlier rows (`republish` runs `DELETE FROM webhook_deliveries WHERE event_id = ?` inside `transaction`. Test 'replaces the earlier rows when an event is republished…' asserts rows.length is 1, a new row id, and `sent.length` is 2.)
- met: I4: concurrent enqueues with the same key create one job; every caller gets it back, one as created and the rest as not created; it runs once; holds on both stores (`catch (error) { … findByIdempotencyKey … return { job: winner, created: false }; }`; the memory store's `insert` no longer awaits between check and set. Test 'creates one job when the same idempotency key is enqueued at the same moment' runs on both stores and asserts one `created`, one id, and `runs` equal to [1].)
- met: Existing tests that asserted the old behaviour are updated; the docs are kept in step; tests are added for the four incidents (`assert.equal(ctx.app.events.unpublished().length, 1);` replaces the 0. README and ARCHITECTURE.md describe the retry, release, republish, lost-job and idempotency behaviour. New files are test/jobs/recovery.test.ts and the 'webhook delivery retries' block.)

Questions a reviewer would ask:

- The lost-run tests simulate the kill with a raw `store.claimNext`, which does not bump `attempts`. In the real queue, is `attempts` written at claim time or only at completion? If it is written at claim, `recoverLost`'s `attempts += 1` double-counts the lost run.

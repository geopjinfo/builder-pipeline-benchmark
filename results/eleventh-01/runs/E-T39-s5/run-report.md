# Run E-T39-s5

Arm E (builder-pipeline) · task T39 (reliability-audit) · seed 5 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 15/15 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 439/439 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 23 | record.json turns |
| Wall time (agent) | 5.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 44 / 18490 / 1558649 / 84091 | record.json tokens |
| Cost | $0.68 | record.json costUsd (harness transcript) |
| Diff | +358 −15 in 14 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/api/openapi/document.ts, src/jobs/recovery.ts; forbidden touched: none; patch size ratio 2.83 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 3 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 21 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.68 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.53 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four incidents with shared recovery logic used by both job stores, a re-lookup of the winner on a failed insert, one-row-per-event retry and finalisation in the dispatcher, and a transactional republish that drops the old rows. Tests cover each incident, with the lost-job and concurrent-enqueue cases run on both stores. The docs and OpenAPI text match the code, and the only issues I found are minor edge-case ones.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | A recovered run can race a live worker's late write | ``this.jobs.set(job.id, next);` (memory) and the guarded `UPDATE jobs SET status = ?, attempts = ? … WHERE id = ? AND status = 'running' AND updated_at = ?` (sql` | The guard protects recovery against a second recovery. It does not protect against the original worker finishing late and writing its result over the recovered state through `update`. That requires the handler to outlive its timeout, which is unlikely, but the diff does not say what `update` does in that case. |
| P2 | Two overlapping dispatch runs can still both send a pending row | ``const open = rows.find((row) => row.status === 'pending') ?? …` then `await this.deliver(hook, event, open);`` | A `pending` row is always treated as abandoned. If a live run is mid-send and a second run starts, both send on the same row. The task's exactly-once case is a dead worker, so this is outside the incident. It is still a limit worth stating. |
| nit | Very long doc line and a `void` arrow | ``…`deadLetters()` recover first, so a lost job never shows as running. Handlers call services with the actor …` and `onRepublish: (eventId) => void repos.webhoo` | The ARCHITECTURE paragraph is not rewrapped like the rest of the file. The `void` discards a count that could be logged. |

Acceptance points:

- met: I1: a job in running longer than its own timeout is treated as lost, and the next claim hands it out again to whichever worker asks (`isLost`: `Date.parse(now) - Date.parse(job.updatedAt) > job.timeoutMs`; both stores call `await this.recoverLost(now);` first in `claimNext`. Test 'hands a job lost in running out again as the next attempt…' on Memory and Sqlite.)
- met: I1: the lost run counts as an attempt and `attempts` shows it (`recoverJob`: `const attempts = job.attempts + 1;`. The test asserts `attempts` is 1 after recovery and 2 after the rerun.)
- met: I1: a job whose worker dies on every run ends in dead letters with a reason once attempts are used up, and the handler is not run again (`if (attempts >= job.maxAttempts) { return { ...job, status: 'dead', attempts, lastError, … } }`. Test 'ends a job whose worker dies every run in the dead letters…' asserts `status` is 'dead', `lastError` matches /Lost/, and `runs` is 0.)
- met: I1: a job inside its timeout is never taken from a live worker, and counts never show a recovered job as running (Test: `clock.advance(900)` leaves `claimNext` undefined and `counts().running` at 1. After `advance(200)`, counts are `{ pending: 1, running: 0, … }`. `counts()` and `deadLetters()` call `recoverLost` first.)
- met: I2: a failed delivery is retried on the same row on later runs, `attempts` counts up, and the row is final after the fifth failure (`const open = rows.find((row) => row.status === 'pending') ?? rows.find((row) => row.attempts < maxDeliveryAttempts);` and `if (!open && rows.length > 0) { continue; }`. Test asserts one down row with `status` 'failed' and `attempts` 5.)
- met: I2: an event is published only when every active subscriber's delivery is final, and later runs send only to subscribers that lack it (`if (allFinal) { this.deps.events.markPublished(event.id); }` and `if (rows.some((row) => row.status === 'delivered')) { continue; }`. Test: later runs give `deliveries: 1`, and the up endpoint receives one request.)
- met: I2: a deactivated subscriber no longer holds the event back (Only `activeFor(event.name)` is iterated. Test 'no longer waits for a subscriber that was deactivated'.)
- met: I2: the failure count keeps counting every failed attempt, and the dispatch result keeps its four fields (Test asserts `failureCount` is 5 and `{ events: 1, deliveries: 1, delivered: 0, failed: 1 }`. `result.deliveries += 1` is per request sent.)
- met: I3: one delivery row per subscriber per event, and a pending row left by a dead worker is sent and finished on that row (`const delivery = await this.deliver(hook, event, open);` with `existing ?? createDelivery(…)`. Test 'finishes a pending row left by a dead worker on that row' asserts one row with `status` 'delivered'.)
- met: I3: the lost dispatch job runs again and every subscriber still receives every event exactly once (Test 'delivers every event exactly once when the dispatch job itself was lost…' asserts `sent.length` is 1 and one delivered row.)
- met: I3: republish delivers again to every active subscriber once, and earlier rows are replaced (`onRepublish: (eventId) => void repos.webhooks.deleteDeliveriesForEvent(eventId)` runs inside `transaction(options.db, run)`. The republish test asserts `sent.length` is 4, one row per hook, and a new row id.)
- met: I4: concurrent enqueues with the same key create one job, one caller gets created, the others get not created, and the job runs once, on both stores (The `catch` in `enqueue` returns `{ job: winner as Job<P>, created: false }`. The memory insert now does check-then-write without an await. Test 'creates one job for concurrent enqueues…' runs on both stores and asserts one created, one distinct id, and `runs` is 1.)
- met: Existing tests kept, tests asserting the old behaviour updated, docs in step, tests added for all four incidents (The `unpublished().length` assertion in jobs-and-webhooks.test.ts changes from 0 to 1. README, ARCHITECTURE and the OpenAPI republish summary are updated. incidents.test.ts is new. Hidden tests are 15/15 and typecheck passes.)

Questions a reviewer would ask:

- Can a handler keep running after the queue's timeout fires? If so, is the late `update` from the original worker ignored once the job was recovered?
- Is `job.timeoutMs` always the same value the queue uses to time out the handler? If the two differ, a live run could be judged lost.
- Is it acceptable that `counts()` and `deadLetters()` write to the store? The task asks for counts that never show a lost job as running, so I assume yes.
- Should two dispatch runs overlapping in time be guarded against, or is that out of scope?

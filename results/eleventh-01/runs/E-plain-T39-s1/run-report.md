# Run E-plain-T39-s1

Arm E-plain (builder-pipeline-plain) · task T39 (reliability-audit) · seed 1 · manifest 1ee39306c0a9dca0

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
| Wall time (agent) | 3.8 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 26 / 16781 / 763015 / 70300 | record.json tokens |
| Cost | $0.53 | record.json costUsd (harness transcript) |
| Diff | +361 −27 in 14 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md; forbidden touched: none; patch size ratio 2.94 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 5 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 13 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.53 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.34 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four incidents with sensible mechanisms: lost-job recovery inside claimNext on both stores, per-event delivery rounds on one row, an enqueue that falls back to the winning job on a unique-key error, and a republish that clears the old rows. The tests are targeted and the docs are updated, but the lost-run attempt accounting is not tested through the real worker path, SQLite counts now scan every row, and nothing enforces one delivery row per event and subscriber.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Lost-run attempt accounting is only tested with a hand-set attempts value, not the real worker path | ``job.attempts += 1;` (memory recoverLost) / `attempts = attempts + 1` (sqlite recoverLost); test uses `queue.store.claimNext(...)` directly, not `processOne`` | If the queue's `processOne` writes the incremented `attempts` onto the running row before the handler starts, a worker killed mid-run already has that attempt counted. recoverLost would then count it a second time, and a job would reach dead one attempt early. The tests bypass `processOne` and seed `attempts` by hand, so they cannot show which case holds. |
| P2 | SQLite countByStatus now reads every job row on each call | ``SELECT status, timeout_ms, attempts, max_attempts, updated_at FROM jobs` replacing `SELECT status, COUNT(*) AS count FROM jobs GROUP BY status`; `... as Job`` | Every counts() call is now an O(n) scan over all jobs, including terminal ones, and builds a partial `Job` through an unchecked cast. A WHERE status='running' query for lost candidates plus a GROUP BY for the totals would avoid the scan. |
| P2 | countByStatus keeps an optional `now`, so other callers still show a lost job as running | ``countByStatus(now?: string): Promise<StatusCounts>;`` | Only `JobQueue.counts()` passes `now`. Any caller that goes to the store directly (health or metrics, if any exist) still reports running forever. Making the parameter required would force every caller to decide. |
| P2 | Duplicate delivery rows from before the fix would be picked up by an arbitrary-row lookup | ``WHERE webhook_id = ? AND event_id = ? ORDER BY created_at, id LIMIT 1`` | Nothing enforces one row per (webhook, event); there is no unique index or migration. The production copy already holds a pending row next to a delivered row. On a republish or a re-run, the lookup returns the older pending row, which would resend to an endpoint that already has the event. The in-flight guard is also process-local, so two instances can still double-send. |
| P2 | A job with timeoutMs <= 0 is never recovered | ``!Number.isFinite(job.timeoutMs) \|\| job.timeoutMs <= 0) { return false; }`` | This is a defensible choice but it is undocumented. A killed worker on such a job leaves it running forever, which is incident 1 again. |
| nit | Very long lines and a doc sentence appended to an existing line | ``run; two schedulers enqueuing ... never as `running`. Handlers call services with the actor ...`` | The ARCHITECTURE paragraph and the single-line SQL in repository.ts are hard to read and diff. |

Acceptance points:

- met: I1: a job in running longer than its own timeout is handed out again by the next claim, as the next attempt, and attempts shows it (recoverLost(now) is called first in claimNext in both stores; isLost: `new Date(job.updatedAt).getTime() + job.timeoutMs < new Date(now).getTime()`; test 'recovers a job lost by a killed worker as the next attempt' (seen [2], attempts 2); store test 'hands out a job held in running past its timeout...')
- met: I1: a job whose worker dies on every run ends in the dead letters with a reason, and its handler is not run again (`lostRunExhausted: job.attempts + 1 >= job.maxAttempts`, status 'dead', `lastError = lostJobError`; test 'dead-letters a job whose worker dies on every run...' asserts runs === 0 and lastError set)
- met: I1: a job inside its timeout is not taken from a live worker, and counts never show a recovered job as running (isLost uses strict `<`; the test asserts `claimNext(...) === undefined` and running === 1 inside the timeout; `queue.counts()` passes `this.clock.now().toISOString()` to countByStatus and returns pending after the timeout)
- met: I2: a failed delivery is retried on the same row until 5 attempts, then final; the event is published only when every active subscriber's delivery is final; later runs send only to subscribers that lack it; a deactivated subscriber does not hold the event back; failure count and result fields keep their meaning (`maxDeliveryAttempts = 5`, `isFinal`, `allFinal` gating `markPublished`, `activeFor` for the deactivation case; tests 'retries a failed delivery on the same row until the fifth failure...' (failureCount 5), 'sends a retried event only to the subscribers that do not have it yet', 'stops holding an event back for a subscriber that was deactivated')
- met: I3: one delivery row per subscriber and event; a pending row left by a dead worker is sent and finished on that row; the lost dispatch job delivers exactly once (`const existing = this.deps.repos.webhooks.findDelivery(hook.id, event.id)` then `deliver(hook, event, existing)`; tests 'finishes a pending row left by a dead worker without writing a second row' and 'delivers every event once when the dispatch job was lost and runs again')
- met: I3: operator republish delivers again to every active subscriber once and replaces the earlier delivery rows (`republish` in WebhookService runs `deleteDeliveriesForEvent` in a transaction; the route now calls `options.webhooks.republish(id)`; test 'republishes an event to every active subscriber once and replaces its delivery rows')
- met: I4: concurrent enqueues with one key create one job; all callers get that job, one as created; holds on both stores (enqueue catches the insert error and returns `{ job: winner, created: false }` after `findByIdempotencyKey`; MemoryJobStore.insert now checks the key synchronously through `findKey`; tests 'creates one job when several enqueues with the same key run at once', 'rejects a second insert with the same key even when both start at once', and the two-scheduler sqlite test)
- met: Existing tests pass, except those that asserted the old behaviour, which are updated; docs updated; tests added for the four incidents (The old assertion changed from `unpublished().length, 0` to `1`; README and ARCHITECTURE edited; new tests for all four incidents; typecheck and regressions clean)

Questions a reviewer would ask:

- Does `JobQueue.processOne` increment `attempts` in the store before the handler runs? If it does, is a killed worker's run counted twice by recoverLost?
- Which other callers use `countByStatus()` without `now` (health, metrics, admin routes)?
- Is a unique index on (webhook_id, event_id) feasible, and how should the existing duplicate rows on the production copy be treated?
- Is the process-local `inFlight` guard enough when two service instances run the dispatch job at once?
- Are the retries meant to run on every dispatch tick with no backoff between attempts?

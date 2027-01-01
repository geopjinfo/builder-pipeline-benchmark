# Run E-T39-s4

Arm E (builder-pipeline) · task T39 (reliability-audit) · seed 4 · manifest 0b36449c0faae4f5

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
| Turns | 23 | record.json turns |
| Wall time (agent) | 5.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 42 / 18750 / 1439995 / 83242 | record.json tokens |
| Cost | $0.66 | record.json costUsd (harness transcript) |
| Diff | +372 −14 in 14 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md; forbidden touched: none; patch size ratio 2.92 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 5 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 21 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.66 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.51 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four incidents with sound, well-guarded logic: recovery with an attempt count and dead-lettering on both stores, retry on the same delivery row with a final state at five attempts, transactional republish, and idempotent enqueue via catch-and-lookup. The remaining issues are minor: no database-level uniqueness for delivery rows, recovery limited to certain read paths, and an optional-dependency fallback in the republish route.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | One row per subscriber and event is enforced only in application code | `const delivery = existing ?? this.deps.repos.webhooks.createDelivery(hook.id, event.id, event.name);` | No unique constraint or migration backs the rule. Two overlapping dispatch runs, for example a live slow run and a recovered one, can both see no row and each create one. The event would then be delivered twice, which is incident 3 again. Reading is also tolerant of duplicates (`own.find(delivered) ?? own[own.length - 1]`), which hides the case instead of preventing it. |
| P2 | Recovery only runs on claim, counts and dead letters | `async counts(): Promise<StatusCounts> {
    await this.store.recoverLost(this.clock.now().toISOString());
    return this.store.countByStatus();` | `getJob(id)`, `listByStatus('running')` and any caller going straight to the store still show a lost job as `running` until the next claim. A read path also now mutates state. This is acceptable for the stated expectation but is inconsistent across the read surface. |
| P2 | Republish silently skips clearing delivery rows when `db` is not supplied | `: options.events.republish(id);` | `db` and `onRepublish` are both optional. If a caller omits `db`, the event is republished but the old rows are kept. The next dispatch then skips every final row and nothing is re-delivered. `app.ts` passes both, so it works today, but the fallback quietly breaks the incident 3 requirement. |
| nit | Inaccurate doc comment and over-long lines | `/** The delivery rows of one event, for the given webhooks. */` | The method takes no webhooks argument. The new ARCHITECTURE.md Jobs sentence and the new repository lines are also far past the surrounding wrap width. |

Acceptance points:

- met: Incident 1: a job in running longer than its own timeout is lost; the next claim on the store hands it out again to any worker (`isLost`: `job.status === 'running' && Date.parse(job.updatedAt) + job.timeoutMs < Date.parse(now)`; both stores call `await this.recoverLost(now);` at the top of `claimNext`. Store test 'recovers a job held in running longer than its timeout as the next attempt'.)
- met: Incident 1: the lost run counts as an attempt and `attempts` shows it (`recoverLostJob`: `const attempts = job.attempts + 1;`. Queue test asserts `runs` is `[2]` and `done?.attempts` is 2.)
- met: Incident 1: a job whose worker dies every run ends in the dead letters with a reason, and its handler does not run again (`if (attempts >= job.maxAttempts) { return { ...job, status: 'dead', ... lastError: reason ...` Tests 'dead-letters a job whose worker dies on every run and never runs its handler again' (`calls` stays 0) and 'moves a job whose worker keeps dying to dead with a reason'.)
- met: Incident 1: a job inside its timeout is never taken from a live worker; counts show a recovered job as pending or finished, never running forever (Strict `<` in `isLost`; store test asserts `claimNext('2024-01-01T00:00:01.000Z')` is `undefined` at exactly the timeout. `counts()` and `deadLetters()` call `recoverLost` first; queue test asserts `running` is 0 and `pending` is 1.)
- met: Incident 2: a failed delivery is retried on later runs on the same row, `attempts` counting up, until attempted five times; the fifth failure is final (`maxDeliveryAttempts = 5`; `isFinal`: `delivery.status === 'failed' && delivery.attempts >= maxDeliveryAttempts`; `deliver(hook, event, existing)` reuses the row. Test 'retries a failed delivery on the same row until five attempts' and 'treats a delivery failed five times as final'.)
- met: Incident 2: an event is marked published only when every active subscriber's delivery is final; later runs send only to subscribers that are not final; a deactivated subscriber does not hold the event back (`if (existing && isFinal(existing)) { continue; }` and `if (!open) { this.deps.events.markPublished(event.id); }`; `activeFor` is the only iteration source. Tests 'does not hold an event back for a subscriber that was deactivated' and `hits.filter(... 'fine').length === 1`.)
- met: Incident 2: the failure count keeps counting every failed attempt, and the dispatch result keeps its four fields with `deliveries` as requests sent (Test asserts `failureCount` is 4 after 4 failures and one success; `result.deliveries += 1` per `deliver` call; results asserted as `{ events: 1, deliveries: 1, delivered: 0, failed: 1 }`.)
- met: Incident 3: one delivery row per subscriber and event; a leftover `pending` row is sent and finished on that row, with no second row (`const delivery = existing ?? ...createDelivery(...)`, where `existing` is the delivered row or the last row. Test 'finishes a pending row left by a dead worker on that row, without a second row' asserts one row with the same id.)
- met: Incident 3: when the dispatch job itself was the lost job, every subscriber still receives every event exactly once (Integration test 'delivers every event exactly once when the dispatch job itself was lost and runs again': `sent.length === 1`, one delivery row, and 0 running.)
- met: Incident 3: republish re-delivers once to every active subscriber and replaces the earlier delivery rows (`onRepublish: (eventId) => repos.webhooks.deleteDeliveriesForEvent(eventId)` runs in the same `transaction` as `republish`. Test 'republishing replaces the earlier rows' asserts 4 sends in total and that the new row ids do not overlap the old ones.)
- met: Incident 4: concurrent enqueues with the same idempotency key create one job; every caller gets it back, one as created, the rest as not created; the job runs once; both stores (Queue `enqueue` catches the insert error and returns `{ job: winner as Job<P>, created: false }`. The memory store check is now synchronous (`this.findByKey`). Tests: queue 'creates one job for concurrent enqueues' (runs is 1), stores test for both implementations, and the sqlite two-scheduler integration test.)
- met: Existing tests stay passing, except tests that asserted the old behaviour, which are updated (The one changed assertion moves from `unpublished().length, 0` to `1`, with a comment. Hidden tests 15/15, 0 regressions.)
- met: Documentation kept in step with the behaviour; tests added for the four incidents (README rows and the ARCHITECTURE webhook flow and Jobs paragraphs are updated. New tests cover all four incidents.)

Questions a reviewer would ask:

- Can a live worker whose handler overruns its timeout have its row recovered and then overwrite it with its own `update()`? Is the queue-level timeout guaranteed to end the handler before the store treats the job as lost?
- Should a database unique constraint on (webhook_id, event_id) back the one-row-per-subscriber rule, given that two dispatch runs can overlap after a recovery?
- Held-back events occupy the `limit` window of `unpublished(limit)` for up to five runs. Is it acceptable that an endpoint outage can delay newer events behind them?
- Should `getJob` and `listByStatus('running')` also recover lost jobs so every read agrees with `counts()`?

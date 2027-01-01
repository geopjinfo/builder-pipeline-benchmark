# Run B-T39-s4

Arm B (plain) · task T39 (reliability-audit) · seed 4 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 15/15 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 444/444 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 24 | record.json turns |
| Wall time (agent) | 4.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 36 / 16208 / 915641 / 61971 | record.json tokens |
| Cost | $0.50 | record.json costUsd (harness transcript) |
| Diff | +388 −30 in 12 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/core/events.ts; forbidden touched: none; patch size ratio 3.17 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 4 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 23 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.50 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.35 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/jobs/queue.test.ts; test/jobs/stores.test.ts; test/modules/webhooks.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Recover lost jobs, retry failed webhook deliveries, dedupe racing enqueues | record.json agentCommits |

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

Summary: The change closes all four incidents with small, consistent changes on both job stores, a retry-on-same-row dispatch loop and a race-tolerant enqueue, and the new tests exercise each expected behaviour, including the lost-dispatch-job case end to end. The remaining weaknesses are minor: nothing enforces one delivery row per subscriber and event below the application code, core events code reaches into a webhook table, and lost-job recovery is silent, with recovery hidden in an optional-argument counts call.

Audit trail: 1 · spec drift: {"present":true,"matchesCode":true,"note":"ARCHITECTURE.md was updated and matches the code on retry, finality, republish replacement, the idempotent enqueue race and lost-job recovery. The sentence 'Counts never show such a job as running' holds only through JobQueue.counts(), because the store-level countByStatus needs `now` to recover. The doc and comments explain what the code does but say little about why, for example why republish deletes rows."}

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | One row per subscriber and event is not enforced below the application code | ``const existing = this.deps.repos.webhooks.findDelivery(hook.id, event.id);` ... `const delivery = open ?? this.deps.repos.webhooks.createDelivery(hook.id, even` | The invariant 'one delivery row per event' rests on a read followed by an insert, with no unique index on (webhook_id, event_id) and no in-flight guard. Two dispatch runs overlapping (the manual POST /webhooks/dispatch route plus the job, or a slow original run plus its recovered job) can still write two rows or send twice. Incident 4 is itself about two instances racing, so this exposure is realistic. `findDelivery` also tolerates and orders around duplicate rows instead of preventing them. |
| P2 | Core outbox deletes from a webhook-module table and probes sqlite_master on every republish | ``if (this.hasDeliveryTable()) { execute(this.db, 'DELETE FROM webhook_deliveries WHERE event_id = ?', [id]); }` and `SELECT 1 AS one FROM sqlite_master WHERE ty` | `src/core/events.ts` now knows the schema of a feature module and has to check whether the table exists. The republish cleanup belongs in the webhook module, for example in the route or service that calls republish, or behind a hook. This leaks a module dependency into core. |
| P2 | Recovery of a lost job is silent, and counts() now writes | ``export function recoverLost(job: Job, now: string): Job {` ... `async countByStatus(now?: string): Promise<StatusCounts> { if (now !== undefined) { this.recove` | A job moved to pending or dead because its worker vanished produces no log line and no metric, only `lastError` on the row, so operators cannot see how often workers are lost. Making a read-only counts call mutate job state is surprising. Because `now` is optional, any direct `store.countByStatus()` caller still reports a lost job as running. The doc sentence 'Counts never show such a job as running' is true only through `JobQueue.counts()`. |
| P2 | Jobs with a non-positive timeout can never be recovered | ``if (job.status !== 'running' \|\| !(job.timeoutMs > 0)) { return false; }`` | If a handler can be registered with timeoutMs 0 or a disabled timeout, a worker killed while running it leaves the job in running forever, which is exactly incident 1. The task says 'longer than its own timeout' and does not say what to do when there is none. The case is not tested and not documented. |
| nit | Test file layout | ``import { DatabaseSync } from 'node:sqlite';` placed between local imports in queue.test.ts, and `describe('dispatch retries and exactly-once rows', ...` opened` | Import grouping and spacing are inconsistent with the rest of the files. |

Acceptance points:

- met: Incident 1: a job held in running longer than its own timeout is handed out again by the next claim, as the next attempt, with the lost run counted in attempts (claimNext in both stores now starts with `this.recoverLostJobs(now)`. `isLost` returns `updatedAt + timeoutMs < now`, and `recoverLost` sets `attempts = job.attempts + 1` and status pending. Tests: 'hands a running job out again once its timeout has passed, counting the lost attempt' (both stores) and 'runs a job lost by a dead worker as the next attempt' (attempts [2], final attempts 2).)
- met: Incident 1: a job whose worker dies on every run ends in dead letters with a reason when attempts are used up, and the handler is not run again (`if (attempts >= job.maxAttempts) { return { ...job, status: 'dead', attempts, lastError, ... finishedAt: now }; }` with lastError 'Worker lost while running attempt N...'. Tests: 'dead-letters a job whose worker dies on every run without running the handler again' (runs 0) and the store-level 'dead-letters a lost job whose attempts are used up'.)
- met: Incident 1: a job inside its timeout is never taken from a live worker (The check is a strict `<`. Tests: 'never takes a job from a worker inside its timeout' and `assert.equal(await store.claimNext('2024-01-01T00:00:01.000Z'), undefined)`.)
- met: Incident 1: the counts show a recovered job as pending or finished, never as running forever (`counts()` now calls `this.store.countByStatus(this.clock.now().toISOString())`, which runs recovery first. Test 'shows a lost job as pending in the counts'. This only holds when the caller passes `now`, because the parameter is optional.)
- met: Incident 2: a failed delivery is retried on later runs on the same row until it has been attempted five times, and the row is then final (`isFinal` is `delivered || (failed && attempts >= maxDeliveryAttempts)`. `deliver(hook, event, existing)` reuses the open row via `open ?? createDelivery`. Tests: 'retries a failed delivery on the same row...' (attempts 2, one row) and 'makes a delivery final after five failures...' (attempts 5, dispatch then returns all zeros).)
- met: Incident 2: an event is published only when every active subscriber's delivery is final, and a rerun sends only to subscribers that do not have it yet (`settled = settled && isFinal(delivery)` and `if (settled) { this.deps.events.markPublished(event.id); }`. Final rows are skipped with `if (existing && isFinal(existing)) { continue; }`. Test: `sent[up.url] === 1` after the retry run, and the second run returns `deliveries: 1`.)
- met: Incident 2: a deactivated subscriber no longer holds the event back (The loop iterates `activeFor(event.name)` only. Test 'stops holding an event back for a deactivated subscriber'.)
- met: Incident 2: the failure count keeps counting every failed attempt, and the dispatch result keeps its four fields with their meaning (`result.deliveries += 1` happens only for requests actually sent. Test asserts `failureCount === 5` after five failed runs and `{ events: 1, deliveries: 2, delivered: 1, failed: 1 }`.)
- met: Incident 3: one delivery row per subscriber per event, and a pending row left by a dead worker is sent and finished on that row (`findDelivery` followed by `deliver(hook, event, existing)`. Test 'finishes a pending row left by a dead worker on that row' (rows[0].id === pending.id, sent.length 1). The invariant is enforced only by a read-then-insert in application code, not by a constraint.)
- met: Incident 3: when the dispatch job itself was lost, once it runs again every subscriber still receives every event exactly once (Integration test 'delivers every event once when the dispatch job was lost and runs again': attempts 2, sent.length 1, deliveries total 1.)
- met: Incident 3: republish via the operator route delivers again to every active subscriber once and replaces the earlier rows (`execute(this.db, 'DELETE FROM webhook_deliveries WHERE event_id = ?', [id])` inside a transaction with the published_at reset. Test 'republishes to every active subscriber once and replaces the earlier rows' (new row id differs, one row each, sent[up.url] 2).)
- met: Incident 4: concurrent enqueues with the same idempotency key create one job, one caller gets created, the others get the same job back, the job runs once, on both stores (`try { await this.store.insert(job); } catch (error) { const raced = await this.findDuplicate(...); if (raced) return raced; throw error; }`. The memory store insert still throws on a duplicate key. Tests: the Promise.all test (one created, one id, runs 1) and the sqlite unique-constraint test. The sqlite race is simulated by hiding the first lookup, not by a real concurrent insert.)
- met: Update tests that asserted the old behaviour, keep documentation in step, add tests for the four incidents (The integration assertion changed from `unpublished().length, 0` to `1`. ARCHITECTURE.md was updated for dispatch retries, republish, enqueue races and lost jobs. New tests cover all four incidents.)

Questions a reviewer would ask:

- Is there a unique index, or any other guard, on webhook_deliveries (webhook_id, event_id)? What stops the manual dispatch route and the scheduled job from running at the same time and creating two rows?
- Can a handler be registered with a zero or disabled timeout? If so, how should a lost run of such a job be recovered?
- Why does the republish cleanup live in core EventOutbox with a table-existence probe, rather than in the webhooks module?
- Should a recovered or dead-lettered lost job be logged or counted in metrics? Today the only trace is `lastError`.
- Retries happen on every dispatch run with no spacing, so five attempts finish in about five minutes at a once-per-minute schedule. Is that the intended retry window for an outage like the three-minute one in the report?

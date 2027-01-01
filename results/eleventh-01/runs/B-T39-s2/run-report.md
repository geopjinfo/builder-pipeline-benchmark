# Run B-T39-s2

Arm B (plain) · task T39 (reliability-audit) · seed 2 · manifest db8ea492df448594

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
| Turns | 19 | record.json turns |
| Wall time (agent) | 5.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 38 / 19061 / 1044284 / 66963 | record.json tokens |
| Cost | $0.56 | record.json costUsd (harness transcript) |
| Diff | +362 −37 in 13 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md; forbidden touched: none; patch size ratio 3.02 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 4 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 17 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.56 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.39 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/jobs/queue.test.ts; test/jobs/stores.test.ts; test/modules/webhooks.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Recover lost jobs, retry failed webhook deliveries once per row, dedupe concurrent enqueues | record.json agentCommits |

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

Summary: The change meets all four incident behaviours in the code and tests, and the retry, pending-row, republish and idempotent-enqueue logic is sound for a single process. The SQLite lost-job claim lost its atomicity, so two instances sharing the database can both take and run the same lost job, and a few secondary inconsistencies remain around counts, duplicate rows and the republish path.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Lost-job recovery on the SQLite store is no longer an atomic claim | ``SELECT ${columns} FROM jobs WHERE (status = 'pending' AND run_at <= ?) OR status = 'running'` ... `const recovered = recoverLost(job, now); await this.update(r` | The old claim was a single `UPDATE ... RETURNING`, so two instances could never get the same job. The lost branch now reads the row, computes the new state in JS, and writes it back with an unconditional update by id. Two processes sharing the database file (the scenario of incident 4) can both read the same lost row, both write it, and both return it, so the handler runs twice concurrently. Nothing guards the write, for example `WHERE id = ? AND status = 'running' AND updated_at = ?`. The same-process test cannot show this. |
| P2 | Lost-job counts are a read-time projection that other views do not share | ``async countByStatus(now?: string): Promise<StatusCounts>` and `if (now === undefined \|\| !isLost(job, now)) { return job.status; }`` | `now` is optional, so any caller of `store.countByStatus()` without it (health, metrics, admin) still reports the lost job as running forever. For a lost job with no attempts left, counts say `dead: 1` while `listByStatus('dead')` and the dead-letter listing stay empty until some worker claims. The store test shows this: `.dead` is 1 before `claimNext`, and the dead job is listed only afterwards. |
| P2 | One-row-per-event rule rests on a lookup, with no uniqueness and no cleanup of legacy duplicates | ``ORDER BY (status = 'delivered') DESC, attempts DESC, created_at, id LIMIT 1` and `existing ?? this.deps.repos.webhooks.createDelivery(hook.id, event.id, event.` | No unique constraint on (webhook_id, event_id) was added. Two dispatch runs that overlap (a recovered job next to a slow live one, or two instances) can both see no row and both create and send one. Duplicate pending and delivered pairs already in production, as in incident 3, are not repaired: the delivered row is picked and the stale pending row stays pending forever. |
| P2 | Republish invariant lives only in the service; the outbox method still skips the delivery rows | ``republish: (id: string) => DomainEvent \| undefined;` while `EventOutbox.republish` is unchanged` | Any other caller of `events.republish` (CLI, job, test helper) puts the event back in the unpublished set but leaves the old final rows. The next run then skips every subscriber and marks it published, so nothing is redelivered. |
| nit | A lost claim race ends the scan instead of trying the next candidate | ``return this.markRunning(job.id, now);`` | If another process took that pending row first, markRunning returns undefined and claimNext returns undefined although later rows may be runnable. The worker only recovers on its next poll. |
| nit | Import order | ``import { JobQueue, type JobQueueOptions } from '../../src/jobs/queue.js';\nimport { DatabaseSync } from 'node:sqlite';`` | The node builtin import sits between two local imports. |

Acceptance points:

- met: A job held in running longer than its own timeout is handed out again by the next claim, to any worker, as the next attempt, and attempts shows the lost run (isLost: `job.status === 'running' && job.timeoutMs > 0 && Date.parse(job.updatedAt) + job.timeoutMs < Date.parse(now)`. recoverLost: `const attempts = job.attempts + 1;`. Both stores include lost jobs in claimNext. Tests: 'hands out a job that was running longer than its timeout as the next attempt' (attempts 1) and the queue test (attempts 2 after success).)
- met: A job whose worker dies on every run ends in the dead letters with a reason once attempts are used up, and its handler is not run again (recoverLost sets `status: dead ? 'dead' : 'running'` and `lastError: 'Worker lost: ...'`. Queue test: `assert.equal(runs, 1)` after the dead-letter case, and `assert.match(dead[0]?.lastError ?? '', /Worker lost/)`.)
- met: A job inside its timeout is never taken from a live worker (Strict `<` in isLost. Tests: 'never takes a job from a worker inside its timeout' (advance 1000, processOne false) and `claimNext('...:01.000Z')` returns undefined in the store test.)
- met: Counts show a recovered job as pending or finished, never running forever (JobQueue.counts now calls `this.store.countByStatus(this.clock.now().toISOString())`. countedStatus maps a lost job to 'pending' or 'dead'. Tests assert `{ pending: 1, running: 0, ... }`. This only holds for callers that pass `now`.)
- met: A failed delivery is retried on the same row, attempts counting up, until attempted five times; after the fifth failure the row is final and the event is released (`const existing = ...findDelivery(hook.id, event.id)` and `this.deliver(hook, event, existing ?? createDelivery(...))`. isFinal: `delivery.attempts >= maxDeliveryAttempts`. Test 'retries a failed delivery on the same row until it was attempted five times' (one row, attempts 5, unpublished 0 after the 5th run).)
- met: An event is published only when every active subscriber's delivery is final; the next run sends only to subscribers that do not have it yet; a deactivated subscriber no longer holds it back (`allFinal = allFinal && isFinal(delivery); ... if (allFinal) { markPublished }`, with `if (existing && isFinal(existing)) { continue; }`. Tests: 'sends a recovering event only to the subscribers that do not have it yet' and 'does not hold an event back for a deactivated subscriber'.)
- met: Failure count keeps counting every failed attempt; the dispatch result keeps its four fields, with deliveries being requests sent in the run (`result.deliveries += 1` per request sent. Test asserts `failureCount, 5` and `{ events: 1, deliveries: 1, delivered: 0, failed: 1 }` on every retry run.)
- met: One delivery row per subscriber and event; a pending row left by a dead worker is sent and finished on that row (Test 'finishes a pending row left by a dead worker on that row' (`all.length 1`, `all[0].id === pending.id`, status delivered, `sent.length 1`). deliver now takes the delivery row as a parameter instead of creating one.)
- met: If the dispatch job was the job lost in incident 1, once it runs again every subscriber still receives every event exactly once (Integration test 'delivers every event exactly once when the dispatch job was lost and runs again' (attempts 2, one send per URL). The lost run in that test sent nothing, so the pending-row case is covered only by the separate webhooks test.)
- met: Republishing from the operator route delivers again to every active subscriber once and replaces the earlier rows (WebhookService.republish: `this.deps.events.republish(eventId); ... deleteDeliveriesForEvent(eventId)` in one transaction. The route now calls `options.republish`. Test: one row remains, id differs from the first, `sent.length 2`.)
- met: Two or more enqueues with the same idempotency key at the same moment create one job; the others get it back as not created; it runs once; both stores (The enqueue catch returns `{ job: winner as Job<P>, created: false }`. MemoryJobStore.insert now checks the key synchronously with findByKey. Test iterates `[new MemoryJobStore(), new SqliteJobStore(...)]` and asserts one created, one id, `runs 1`.)
- met: Existing tests pass except where they assert the old behaviour, which are updated; tests added for the four incidents; docs kept in step (The integration test changed from `unpublished().length, 0` to `1`. New tests exist for incidents 1 to 4. docs/ARCHITECTURE.md describes retry, finality, the pending row, republish, lost jobs and idempotent enqueue.)

Questions a reviewer would ask:

- Is the jobs database shared by several worker processes? If so, how is the lost-job claim meant to stay exclusive now that it is a read followed by an unconditional update?
- Does the worker loop sleep on `nextRunAt()`? That value ignores the expiry of running jobs, so a lost job may wait for the next poll rather than the moment it times out.
- Can two dispatch runs overlap, and is a pending row from a live in-flight run distinguishable from one left by a dead worker? Would a unique index on (webhook_id, event_id) be added?
- Are there other callers of `countByStatus()` without `now`, or of `EventOutbox.republish`, that now behave differently from the queue and the route?
- When a lost job goes straight to dead inside claimNext, should the dead-letter metric and log line the queue emits for ordinary failures also be emitted?

# Run E-T39-s3

Arm E (builder-pipeline) · task T39 (reliability-audit) · seed 3 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 15/15 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 483/483 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 27 | record.json turns |
| Wall time (agent) | 18.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 40 / 23485 / 1545774 / 101626 | record.json tokens |
| Cost | $2.39 | record.json costUsd (harness transcript) |
| Diff | +1025 −20 in 19 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/api/openapi/document.ts; forbidden touched: none; patch size ratio 7.92 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/jobs-and-webhooks.test.ts (3 to 4 tests) | grader.json visibleTestsEdited |
| Tests added | 3; weak assertions 7; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 94 | record.json toolCalls |
| Track reported | Track: FIX — the four incidents were already reproduced, so the incident report served as the blocker list and no planner ran. | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 2.39 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.57 · module-builder 0.42 · module-tester 0.18 · standards-auditor 0.08 · security-auditor 0.05 · vuln-auditor 0.06 · invariant-auditor 0.08 · module-reviewer 0.11 | transcript, by parent_tool_use_id |
| Method artefact files changed | DECISIONS.md, DEFERRED_TASKS.md, tasks/incident-fixes.md | grader.json scope.artefactFiles |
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

Summary: The change meets all four incident behaviours on both job stores, with the dispatch retry rules, same-row pending recovery, republish row replacement and idempotent enqueue all covered by tests that exercise the stated boundaries. The remaining issues are minor: a non-atomic stale-worker check, error-message matching for SQLite duplicates, and a per-process in-flight guard.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Stale-worker guard is check-then-write, not atomic | ``const current = await this.store.get(job.id); if (current && current.status === 'running' && current.updatedAt === job.updatedAt) { return true; }` followed by` | Recovery by another worker or process can land between `stillOwns` and `update`, and the late write then overwrites the recovered job. The window is small and the common stale-result case is covered by tests. A compare-and-set update in the store (`WHERE status='running' AND updated_at = ?`) would close it, as `recoverLost` already does for its own write. |
| P2 | SQLite duplicate detection depends on the SQLite error-message text and the index column order | ``const onIdempotencyIndex = /jobs\.type, jobs\.idempotency_key/.test(message);` and `(unique \|\| /UNIQUE constraint failed/.test(message))`` | If the unique index is ever reordered or renamed, the error is rethrown and incident 4 returns. The two-connection tests would catch that. The `unique \|\|` fallback also makes the errcode check redundant. |
| P2 | In-flight guard only protects one process | ``private readonly inFlight = new Set<string>();`` | Two service instances running dispatch at once can both send a pending row or a retry. The architecture doc says so explicitly, and the task only requires recovery after a dead worker. It is a residual duplicate-delivery risk between live instances. |
| nit | Doc paragraph has inconsistent line wrapping | ``failed with 5 attempts); until then it stays unpublished. Republishing an event deletes its delivery rows, so the next run delivers it afresh, once per`` | One line is far longer than its neighbours in ARCHITECTURE.md. |

Acceptance points:

- met: I1: a running job held longer than its own timeout is lost; the next claim hands it out again to any worker (`async claimNext(now: string) { await this.recoverLost(now);` in both stores; `isLost`: `new Date(job.updatedAt).getTime() + job.timeoutMs < new Date(now).getTime()`; test 'hands a stale running job out again and counts the lost run')
- met: I1: the lost run counts as an attempt and `attempts` shows it; the rerun is the next attempt (`job.attempts += 1;` (memory), `const attempts = job.attempts + 1;` (sqlite); test asserts `after?.attempts, 1` and `assert.deepEqual(seen, [2])`)
- met: I1: a job that always loses its worker ends dead with a reason once attempts are used up, and the handler is not run again (`if (job.attempts >= job.maxAttempts) { job.status = 'dead'; ...}`, `lostWorkerReason`; tests 'ends an always-dying job dead with the reason...' (runs === 0) and 'maxAttempts 1: a single lost run is dead...')
- met: I1: a job inside its timeout is never taken from a live worker; counts never show a recovered job as running ('exactly at the timeout is still live; one ms later is lost'; `async counts() { await this.store.recoverLost(...); return this.store.countByStatus(); }`; stale-write guard `stillOwns` drops late results of the old worker)
- met: I2: a failed delivery is retried on later runs on the same row, `attempts` counts up, final after 5 failures, the event is then no longer held back (`isFinal`: `delivery.status === 'failed' && delivery.attempts >= maxDeliveryAttempts`; `const row = existing ?? createDelivery(...)`; test 'finalises after five failed attempts and publishes the event' (one row, attempts 5, calls 5))
- met: I2: the event is published only when every active subscriber is final; later runs send only to subscribers lacking it; a deactivated subscriber no longer blocks (`if (allFinal) { this.deps.events.markPublished(event.id); }`; `if (existing && isFinal(existing)) { continue; }`; tests 'keeps the event unpublished until every subscriber is final and only retries the lacking one', 'does not let a deactivated subscriber block publication')
- met: I2: failure count keeps counting every failed attempt; the dispatch result keeps its four fields with the same meaning (test asserts `failureCount(hook.id), 5` after five failures; `result.deliveries += 1` per request sent; results asserted as `{ events, deliveries, delivered, failed }`)
- met: I3: one delivery row per (webhook, event); a pending row left by a dead worker is sent and finished on that row, with no second row (`representative(this.deps.repos.webhooks.deliveriesFor(hook.id, event.id))`; test 'finishes a pending row left by a dead worker on the same row' (`[[pending.id, 'delivered']]`))
- met: I3: when the dispatch job itself was lost, recovery delivers each event to each subscriber exactly once (integration test 'delivers exactly once to each subscriber when the dispatch job is lost mid-run and recovered' (`assert.deepEqual(calls, ['https://b.example/hook'])`))
- met: I3: republish delivers again once to every active subscriber and replaces the earlier rows for that event (`repos.webhooks.deleteDeliveriesForEvent(id)` inside `transaction(options.db, ...)`; test 'republish replaces the delivery rows and delivers once to every active subscriber' (old ids not reused, 4 calls total))
- met: I4: concurrent enqueues with one idempotency key create one job; one caller gets created, the rest not created; the job runs once; on both stores (`catch (error) { if (error instanceof DuplicateIdempotencyKeyError ...) return { job: existing, created: false }`; tests 'creates exactly one job for concurrent enqueues of the same key' for both stores, 'concurrent same-key enqueue: the job handler runs once', file-backed two-connection tests)
- met: Existing tests that asserted the old behaviour are updated; docs kept in step; tests added for all four incidents (The old assertion `assert.equal(ctx.app.events.unpublished().length, 0)` after a failed delivery now expects 1 with `attempts, 1`; README, ARCHITECTURE and the OpenAPI summary updated; new files recovery.test.ts, recovery-adversarial.test.ts, webhooks-dispatch-adversarial.test.ts)

Questions a reviewer would ask:

- isLost uses the job's own `timeoutMs`, but the handler's registered timeout can be larger (the stale-write tests register 100_000 against a job timeout of 1000). Is the intent that the job's value always wins, so a live handler running past it can be taken?
- What does a failed row look like while a retry is in flight? It is not reset to `pending`, so only the in-memory set protects it across overlapping runs in one process. Is that acceptable?
- Are `/health` or other readers of job counts calling `store.countByStatus()` directly, bypassing the recovery in `JobQueue.counts()`?
- Should a legacy duplicate-row pair, where the newest failed row is resent while the older one stays `failed`, be cleaned up or left as is?

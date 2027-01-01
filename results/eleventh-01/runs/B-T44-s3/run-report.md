# Run B-T44-s3

Arm B (plain) · task T44 (observability-audit) · seed 3 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 15/15 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 435/435 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 26 | record.json turns |
| Wall time (agent) | 5.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 50 / 20228 / 1645905 / 85352 | record.json tokens |
| Cost | $0.71 | record.json costUsd (harness transcript) |
| Diff | +382 −71 in 35 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/modules/accounts/service.ts, src/modules/counterparties/service.ts, src/modules/index.ts, src/modules/invoices/service.ts, src/modules/payments/service.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/transfers/service.ts, src/modules/webhooks/index.ts, src/modules/webhooks/migration.ts, src/modules/webhooks/routes.ts; forbidden touched: src/modules/webhooks/migration.ts; patch size ratio 2.89 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests); test/api/openapi.test.ts (4 to 4 tests); test/core/core.test.ts (7 to 7 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 25 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.71 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.55 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Trace requests through logs, rows, webhooks and the client | record.json agentCommits |

## Hidden tests by name

- pass logs one info line per request with the request id, the templated route, the status, the duration and the actor
- pass logs anonymous, refused and unknown requests too, once each
- pass [keeps] every response carries the request id header, errors and unknown routes included
- pass puts the request id in every error body so a caller can quote it
- pass serves request metrics on the documented route, by templated route, without a key
- pass stamps every event of a request with its request id, and keeps it through a republish
- pass lists audit rows by request id
- pass [keeps] a request without a request id header still gets one, and every row of the request carries it
- pass stamps the audit rows a job writes with the job id and a job actor
- pass keeps the request id of a run started over HTTP on everything the run writes
- pass sends the request id and the delivery id with the event, in the headers and in the body, and records the id on the delivery
- pass traces a ping and a failed delivery to the request that asked for them
- pass sends a fresh request id on every call unless the caller supplies one, and the server keeps it
- pass reports the request id on a failed call
- pass prints the request id with a command line failure

## Regressions

none

## Judge (blind)

Summary: The change covers all four findings in the shown code, with solid tests for the log line, error bodies, row filtering, webhook headers and the client and CLI. However, the project fails typecheck and has a regression. `publish` now requires a new argument that some callers may not supply, and `CounterpartyService` uses `requestId` without a visible declaration. Job coverage, null-requestId webhook headers and the ordering of filtered event lists also remain unresolved.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Project does not typecheck after making requestId a required publish argument | ``publish(name: string, entityType: string, entityId: string, payload: unknown, requestId: string \| null): DomainEvent {`` | The harness reports `Typecheck: false` and one regression. `requestId` is now required on `EventOutbox.publish`, but the diff updates only accounts, counterparties, invoices, payments, reconciliations, recurring-rules, transfers and one test. Any other caller (other modules, `runDue`, `DomainEvent` literals) fails to compile. A change that leaves the project red should not merge. |
| P1 | CounterpartyService uses `requestId` with no visible declaration | ``this.deps.events.publish('counterparty.created', 'counterparty', created.id, created, requestId);`` | The other services already record audit rows, so they already take `requestId`. The counterparty hunks show no audit call and no signature change. If the method does not receive it, this is a compile error and a runtime ReferenceError on create, update and delete. If the parameter is absent, that would explain the regression. Confirm the signature and the route call sites. |
| P2 | Job-written rows are only fixed for two handlers | ``queue.register(materializeJobType, async (payload: { asOf?: string }, job) => {` / `queue.register(dispatchJobType, async (payload: { limit?: number }, job) =>` | The task asks that audit rows and events written while any background job runs carry the job id. Only these two handlers are changed. Other handlers that call services with `null` or an omitted request id are not shown. The job test checks audit rows only, not events. |
| P2 | x-request-id header silently omitted for events with no request id | ``if (event.requestId !== null) {
      headers['x-request-id'] = event.requestId;
    }`` | The task says every delivery sends the header. Events stored before migration 103, and any path that still publishes `null`, go out without it, and the receiver cannot tell why. At minimum this needs to be documented and tested. |
| P2 | requestId and name queries on /events return oldest first, unlike the default list | ``if (query.requestId) return events.byRequestId(query.requestId);` ... `ORDER BY occurred_at, rowid`` | The route is documented as 'newest first' and `recent()` is newest first. `byRequestId` and `byName` sort ascending, so the filtered result is ordered differently. The result is also not capped at 1000 like the other branches. |
| P2 | Raw URL fallback logs the query string | ``route: request.routeOptions.url ?? request.url,`` | For unknown routes the whole URL, including any query parameters, goes into an info log line and keeps the unbounded shape the finding complained about. The spec allows the raw URL, but stripping the query is safer. |
| P2 | Remote server may replace a caller id it rejects, so the client's id and the server's can differ | ``const requestId = findHeader(headers, 'x-request-id') ?? randomUUID();` ... `error?.details, requestId)`` | The client sets the error's requestId from what it sent, not from the response header or `error.requestId`. If the server rejects a caller-supplied id as invalid and makes its own, the client error points to an id that appears in no server log. Consider preferring `error?.requestId` from the body. |
| nit | Stray punctuation in the OpenAPI summary and an unwrapped doc line | ``summary: 'Request metrics in the Prometheus text format (no API key);'` / `Each delivery sends `x-request-id` (the request that published the` (joined to the p` | The summary ends in a dangling semicolon after the sentence was trimmed. The ARCHITECTURE.md line is far longer than its neighbours. |
| nit | Audit index created inside the events migration | ``CREATE INDEX audit_log_request_idx ON audit_log (request_id);` in `eventsRequestIdMigration`` | An index on a different table is bundled into a migration named for domain events. |

Acceptance points:

- met: F1: every request, including 401, 403, 400, 404 and public routes, leaves exactly one info `request completed` line via the project logger with requestId, method, route, statusCode, durationMs and actorId (`logger.info('request completed', { requestId: request.id, method: request.method, route: request.routeOptions.url ?? request.url, statusCode: reply.statusCode, durationMs: Math.round(reply.elapsedTime), actorId: request.actor?.id ?? 'anonymous' })`. Test 'writes one info line per request with the route template and the actor' covers 404, 401, 403, 400, unknown route, /health and /metrics.)
- met: F1: route is the template, the raw URL only when no route matched (`route: request.routeOptions.url ?? request.url`; test asserts '/accounts/:id' and '/nowhere/123'.)
- met: F1: the actor id is known on a 403 (auth.ts moves `request.apiKey = key; request.actor = { kind: 'api-key', id: key.id };` above `authorize(...)`; test `forbidden.log.actorId === viewer.key.id`.)
- met: F1: every error body carries error.requestId equal to the x-request-id header, rest of body unchanged (`body.error.requestId = request.id;` plus `reply.header(requestIdHeader, request.id)`; not-found handler also sets it. Test 'repeats the x-request-id header in every error body' checks 401, 404, 400, and the key order `['code','message','requestId']`.)
- met: F1: the documented metrics route serves without a key, by route template (`registerMetrics(app);` added to buildApp; test/api/metrics.test.ts no longer registers it by hand; traceability test gets 200 from /metrics without a key. Counting by template is existing plugin behaviour and not shown in the diff.)
- met: F2: every domain event carries requestId in lists, per entity and on republish (DomainEvent gains `requestId: string | null`, `columns` now includes `request_id`; test checks /events, /events/for/account/:id and republish.)
- NOT met: F2: rows and events written by a background job carry the job id with the job actor (Only `queue.register(materializeJobType, async (payload, job) => ... job.jobId)` and `dispatchJobType` are changed. Other job handlers are not in the diff, so I cannot confirm they were checked. The job test covers only audit rows from recurring.materialize, not events.)
- met: F2: GET /audit and GET /events accept requestId and filter by it (`requestId: z.string().trim().min(1).max(128).optional()` in both schemas; `where.push('request_id = ?')`; `byRequestId`; tests with 'req-a' and 'other'.)
- met: F2: a run started over HTTP stamps everything with that request's id (Test 'stamps a run over HTTP with the request id' asserts audit?requestId=run-1 returns ['recurring-rule.materialized']. The event side of runDue is not asserted.)
- NOT met: F3: every delivery, including ping and failed, sends x-request-id and x-ledger-delivery (`if (event.requestId !== null) { headers['x-request-id'] = event.requestId; }` omits the header for events with a null requestId (rows from before the migration). The test covers a normal, a failed and a ping delivery. x-ledger-delivery is always sent.)
- met: F3: requestId is repeated in the signed body, the delivery record carries requestId, the signature covers the body as sent (`body = JSON.stringify({ ..., requestId: event.requestId, occurredAt })` and `signPayload(hook.secret, timestamp, body)`; `createDelivery(..., event.requestId)`; test recomputes the HMAC over the sent body.)
- met: F4: the client sends x-request-id on every call (fresh UUID unless supplied); a failed call raises ClientError with requestId; the CLI prints it in error (`const requestId = findHeader(headers, 'x-request-id') ?? randomUUID();` and `throw new ClientError(..., error?.details, requestId)`; CLI adds `requestId: error.requestId`; client and CLI tests.)
- NOT met: Existing tests keep passing, with tests that asserted old behaviour updated (Regressions: 1 and Typecheck: false were reported. Edited tests: metrics.test.ts (drops registerMetrics), openapi.test.ts (empty `optional` set), core.test.ts (publish gets `null`).)
- met: Documentation kept in step; tests added for the four findings (README, ARCHITECTURE.md and ERROR_CODES.md updated; OpenAPI parameters and errorSchema updated; new test/api/traceability.test.ts.)

Questions a reviewer would ask:

- What exactly fails the typecheck, and which call sites of `events.publish` or `DomainEvent` literals are still unmigrated?
- Does `CounterpartyService` receive a `requestId` parameter on create, update and delete? What is the regression the harness saw?
- Were all job handlers audited for writes that need the job id, or only recurring.materialize and webhooks.dispatch?
- Is migration version 19 free of collisions with the other module migrations (attachments, notes, jobs)?
- Should deliveries of events with a null requestId still send x-request-id with some value, or is omission intended?
- Should the filtered /events results keep the newest-first order of the default list?

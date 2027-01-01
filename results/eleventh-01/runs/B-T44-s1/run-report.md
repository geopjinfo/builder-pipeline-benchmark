# Run B-T44-s1

Arm B (plain) · task T44 (observability-audit) · seed 1 · manifest db8ea492df448594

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
| Turns | 27 | record.json turns |
| Wall time (agent) | 6.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 54 / 21951 / 1940841 / 98455 | record.json tokens |
| Cost | $0.81 | record.json costUsd (harness transcript) |
| Diff | +428 −72 in 35 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/api/plugins/metrics.ts, src/modules/accounts/service.ts, src/modules/counterparties/service.ts, src/modules/index.ts, src/modules/invoices/service.ts, src/modules/payments/service.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/transfers/service.ts, src/modules/webhooks/migration.ts, src/modules/webhooks/routes.ts; forbidden touched: src/modules/webhooks/migration.ts; patch size ratio 3.18 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests); test/core/core.test.ts (7 to 7 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 26 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.81 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.64 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Trace requests through logs, audit rows, events, webhooks, client and CLI | record.json agentCommits |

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

Summary: The change covers all four findings with sensible log, header, filter, webhook and client wiring, and the added tests are broadly meaningful. However, typecheck fails with one regression because the new required `requestId` argument to `EventOutbox.publish` was only partly propagated. There are also an unverified migration version, an unverified counterparty `requestId`, and a mislabelled fallback on delivery.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P0 | Required fifth argument to publish breaks the build and likely other callers | ``publish(name: string, entityType: string, entityId: string, payload: unknown, requestId: string \| null): DomainEvent {`` | Typecheck fails and one existing test regressed. The diff touches only seven modules' publish calls. Any other publisher (e.g. other modules, recurring-rule materialize, webhook or job code) still passes four arguments and no longer compiles. A required parameter on a shared API with a partial caller update is the likely cause. |
| P1 | Counterparty service uses requestId that may not be in scope | ``this.deps.events.publish('counterparty.created', 'counterparty', created.id, created, requestId);`` | The counterparty hunks show no `audit.record(... requestId)` call, unlike the other services. The diff does not show `requestId` being added to the create, update or delete signatures or to their route callers. If it is not a parameter this is a compile error, and if it is not passed from the routes the events get no id. |
| P1 | Webhook migration version 19 may collide with an existing module migration | ``version: 19,
  name: 'add_webhook_deliveries_request_id',`` | Module migrations are numbered in registration order (webhooks, attachments, notes, jobs follow). Version 19 is a guess at a free slot. A duplicate version would break the migration runner. Nothing in the diff shows 19 is free, and the migration cannot be edited once shipped. |
| P1 | Legacy and null-id events are delivered under the dispatcher's id | ``const delivery = await this.deliver(hook, event, event.requestId ?? requestId);`` | A receiver is told the request that caused the event is the dispatch job or request, which is wrong. The spec wants the event's own request id. |
| P2 | Metrics label cardinality for unmatched routes | ``return request.routeOptions.url ?? request.url;`` | The metrics hook now shares routeOf, so every unknown URL (including query strings) becomes its own series. The spec asks for counting by route template, and the raw-URL fallback is only specified for the log line. |
| P2 | Test hygiene and coverage gaps | ``new LedgerClient({ baseUrl: (client.http as unknown as { baseUrl: string }).baseUrl, ...`` | The test reaches into private state through a cast. The HTTP-run test checks only the audit row, not events. The final events query asserts only a 200 status. The OpenAPI delivery schema is not updated with requestId. |
| nit | Over-long line in ARCHITECTURE.md | ``the subscribed webhooks with an HMAC signature, records a delivery row, and marks the event published. Each delivery carries `x-request-id` (the request that p` | The line is far past the wrapped width of the surrounding text. |

Acceptance points:

- met: F1: every request leaves exactly one info `request completed` line with requestId, method, route template, statusCode, durationMs, actorId, via the project logger (`logger.info('request completed', { requestId: request.id, method: request.method, route: routeOf(request), statusCode: reply.statusCode, durationMs: ..., actorId: request.actor?.id ?? 'anonymous' })`; tests 'logs one info line per request...' and 'logs refused, malformed, unknown and public requests' (401, 400, 404, 200, 403))
- met: F1: a 403 request still logs the key id as actorId (auth.ts moves `request.actor = { kind: 'api-key', id: key.id };` ahead of `authorize(...)`; test expects viewer.key.id for the 403)
- met: F1: every error body carries error.requestId equal to the x-request-id header, rest of body unchanged (`body.error.requestId = request.id;` and the not-found handler's `requestId: request.id`; test 'carries the request id in every error body'. Not shown: whether the 5xx/unexpected-error branch of the handler also sets it.)
- met: F1: documented /metrics route serves the exposition format without a key, counting by route template (`registerMetrics(app);` added to buildApp; test 'serves the documented metrics route without a key' checks `route="/accounts/:id"`)
- NOT met: F2: every domain event carries requestId wherever events are read (`publish(name, entityType, entityId, payload, requestId: string | null)` is now required, but the diff updates only accounts, counterparties, invoices, payments, reconciliations, recurring-rules and transfers. Typecheck is false and there is one regression, so other callers were most likely missed.)
- met: F2: audit rows and events written by a background job carry the job id as requestId (`runDue(asOf, { kind: 'job', ... }, job.jobId)` and `dispatchPending(..., job.jobId)`; test 'stamps rows written by a background job with the job id')
- met: F2: GET /audit and GET /events accept requestId and filter by it (`requestId: z.string().trim().min(1).max(128).optional()` in both schemas; `where.push('request_id = ?')`; `options.events.byRequestId(query.requestId)`)
- met: F2: a run started over HTTP stamps everything with that request's id (test 'stamps a run started over HTTP with that request id' asserts the audit row only. No assertion on the events that run published.)
- met: F3: every delivery sends x-request-id and x-ledger-delivery, repeats requestId in the signed body, and the record carries requestId (`'x-ledger-delivery': delivery.id`, `headers['x-request-id'] = requestId`, `requestId, occurredAt: event.occurredAt` in the body, `requestId` on WebhookDelivery; tests for a failed delivery and a ping)
- NOT met: F3: x-request-id is the request id of the event (`this.deliver(hook, event, event.requestId ?? requestId)` labels an event with a null requestId (pre-migration rows) with the dispatcher's id. The header is then not the event's request id.)
- met: F4: client sends x-request-id on every call (fresh UUID unless supplied), the failed call raises ClientError with requestId, and the CLI prints it in error (`?? randomUUID()`, `new ClientError(..., error?.details, requestId)`, `details: error.details, requestId: error.requestId`; CLI and client tests)
- NOT met: Existing tests pass except those asserting the old behaviour; docs in step; tests added for the four findings (Regressions: 1 and Typecheck: false. README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and the OpenAPI document are updated, and test/api/traceability.test.ts is added.)

Questions a reviewer would ask:

- Which callers of events.publish were not updated, and why does typecheck fail? Which existing test regressed?
- Do the counterparty service methods take requestId, and do the routes pass it?
- Is migration version 19 unused by every module migration?
- Why fall back to the dispatcher's id for events without a requestId rather than omit the header?
- Should unmatched routes be collapsed into one label (such as `unmatched`) in the metrics?
- Does the unexpected-error (5xx) branch of the error handler also set error.requestId?

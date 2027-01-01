# Run B-T44-s4

Arm B (plain) · task T44 (observability-audit) · seed 4 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 15/15 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 438/438 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 28 | record.json turns |
| Wall time (agent) | 4.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 54 / 19979 / 1821341 / 91114 | record.json tokens |
| Cost | $0.75 | record.json costUsd (harness transcript) |
| Diff | +399 −68 in 34 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/api/plugins/metrics.ts, src/modules/accounts/service.ts, src/modules/counterparties/service.ts, src/modules/index.ts, src/modules/invoices/service.ts, src/modules/payments/service.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/transfers/service.ts, src/modules/webhooks/index.ts, src/modules/webhooks/migration.ts, src/modules/webhooks/routes.ts; forbidden touched: src/modules/webhooks/migration.ts; patch size ratio 2.97 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 27 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.75 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.60 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Trace requests through logs, rows, webhooks, client and CLI | record.json agentCommits |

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

Summary: The change threads a request id through the log line, error bodies, metrics, events, audit rows, jobs, webhook deliveries, client and CLI, and the new tests cover each of the four findings. The gaps are minor: deliveries for events with no request id omit `x-request-id`, a defaulted `publish` parameter lets missed call sites compile, filtered event lists use a different order, and one README sentence now reads wrongly.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Webhook deliveries silently drop x-request-id when the event has no request id | `if (event.requestId !== null) {
      headers['x-request-id'] = event.requestId;
    }` | The task says every delivery sends x-request-id. Events that predate the new column, or that are published by a path which did not pass an id, are sent without the header and with `requestId: null` in the body. Nothing flags or tests this case, so the gap is invisible to the receiver and to the operator. |
| P2 | requestId is an optional parameter with a null default on publish, so a missed call site compiles | `publish(name: string, entityType: string, entityId: string, payload: unknown, requestId: string \| null = null): DomainEvent {` | The change depends on every caller of `publish` being edited by hand. The default lets any call site that was missed type-check and produce an event with no request id. That would break finding 2 and also finding 3's header. A required parameter would make the compiler find them. The diff shows the edits only in 7 services. |
| P2 | Events filtered by requestId come back oldest first, while the other event lists are newest first | `SELECT ${columns} FROM domain_events WHERE request_id = ? ORDER BY occurred_at, rowid` | The OpenAPI summary for GET /events says 'newest first' and `recent()` uses `ORDER BY occurred_at DESC`. With `?requestId=` the same route returns ascending order, so the ordering of the reply changes depending on which filter is used. |
| P2 | README sentence about key requirements is now wrong | `Every request except `GET /health`, `GET /openapi.json` and
`GET /metrics` (request counts and latency by route template, Prometheus text format) needs no key.` | The original ended '... must carry a key in the x-api-key header'. The edit leaves 'Every request except X, Y and Z needs no key', which reads as the opposite of the rule. The statement that all other routes need x-api-key is lost. |
| nit | A caller-supplied empty x-request-id is kept by the client | `if (existing) {
    return headers[existing]!;
  }` | `existing` is the header name, so an empty value passes the check. The client then sends an empty header and reports `requestId: ''`, while the server generates its own id. The two ids no longer match and the error carries an unusable id. |
| nit | request.apiKey is now set before the permission check | `request.apiKey = key;
    request.actor = { kind: 'api-key', id: key.id };
    authorize(key, request.routeOptions.config.permission);` | The reorder is needed to attribute 403s through `request.actor`. `request.apiKey` previously existed only for authorized requests, and now exists for forbidden ones too. Nothing in the diff relies on the old behaviour, but the change is unremarked. |

Acceptance points:

- met: F1: every request (401, 403, 400, 404, public routes) leaves exactly one info-level `request completed` line with requestId, method, route template, statusCode, numeric durationMs and actorId (key id or `anonymous`) (`logger.info('request completed', { requestId: request.id, method: request.method, route: routeOf(request), statusCode: reply.statusCode, durationMs: Math.round(reply.elapsedTime), actorId: request.actor?.id ?? 'anonymous' })`; auth now sets `request.actor = { kind: 'api-key', id: key.id }` before `authorize(...)` so a 403 names the key. Test 'logs refused, malformed, unknown and public requests' checks [route, status, actor] for 401, 400, 404 and /health.)
- met: F1: every error body carries error.requestId equal to the x-request-id response header, rest of body unchanged (`body.error.requestId = request.id;` in the error handler and `{ code: 'not_found', message: ..., requestId: request.id }` in the not-found handler. Test 'carries the request id in every error body...' compares it with `unauthorized.headers['x-request-id']` and `missing.headers['x-request-id']`.)
- met: F1: the documented metrics route serves the exposition format without a key, counting by route template (`registerMetrics(app);` added in buildApp; the metrics test no longer registers it itself; new test asserts a 200 on /metrics with no key and `ledger_requests_total{method="GET",route="/accounts",status="4xx"} 1`.)
- met: F2: every domain event carries requestId in lists, per entity and republish (`requestId: string | null` on DomainEvent, `request_id` column added by `eventsRequestIdMigration` (version 103), and `publish(..., requestId)` called in the account, counterparty, invoice, payment, reconciliation, recurring-rule and transfer services. Test checks the list, `/events/for/account/:id` and republish all return 'req-a'. Services not in the diff (entries, notes, attachments, webhooks, and any publish after `setStatus(invoice.id, 'paid', now)` in payments) are not visible, so complete coverage is unconfirmed.)
- met: F2: audit rows and events written by a background job carry the job id as requestId, with the job actor (`runDue(asOf, { kind: 'job', id: materializeJobType }, job.jobId)` and `dispatchPending(..., { kind: 'job', id: dispatchJobType }, job.jobId)`; test 'stamps rows written by a background job with the job id' filters /audit by the job id and checks `actorKind === 'job'`.)
- met: F2: GET /audit and GET /events accept a requestId filter; an HTTP-started run stamps its writes with that request's id (`requestId: z.string().trim().min(1).max(128).optional()` in both query schemas; `where.push('request_id = ?')`; `options.events.byRequestId(query.requestId)`. Test 'stamps a due-rules run over HTTP with that request id' uses 'run-1'.)
- NOT met: F3: every delivery (including ping and failed) sends x-request-id and x-ledger-delivery, repeats requestId in the signed body, and the delivery record carries requestId; the signature covers the body as sent (`'x-ledger-delivery': delivery.id`, `requestId: event.requestId` inside the signed JSON body, and `createDelivery(..., event.requestId)` are all present. However `if (event.requestId !== null) { headers['x-request-id'] = event.requestId; }` omits the header for any event whose requestId is null (events stored before migration 103, or published by code that did not pass an id). The tests only cover events that do have an id.)
- met: F4: the client sends x-request-id on every call (fresh UUID unless supplied), raises ClientError with a requestId property equal to that id, and the CLI prints requestId inside the error object (`const requestId = requestIdOf(headers);` with `randomUUID()`; `new ClientError(..., error?.details, requestId)`; CLI `{ ..., details: error.details, requestId: error.requestId }`. Tests compare `[first.requestId, second.requestId]` with the headers seen, check a supplied 'X-Request-Id' of 'mine-1', and check the CLI output equals `seen[0]`.)
- met: Existing tests keep passing, updated only where they asserted old behaviour; docs kept in step; tests added for all four findings (Hidden tests 15/15 and no regressions. test/api/metrics.test.ts drops its own `registerMetrics(app)`. test/integration/traceability.test.ts covers all four findings. README, CONVENTIONS, ERROR_CODES and OpenAPI are updated.)

Questions a reviewer would ask:

- Which other call sites publish events or write audit rows (entries, notes, attachments, exchange rates, webhook create/update, the invoice-paid transition inside payment settlement)? Do they all pass requestId? Can `publish`'s requestId be made required so the compiler proves it?
- What should x-request-id and `requestId` contain for deliveries of events that predate migration 103? Is a missing header acceptable for those, or should something be sent?
- Does anything outside buildApp (for example the server entry point) still call `registerMetrics(app)`? Doing so would now register /metrics twice.
- Is migration version 19 for webhook_deliveries free of collisions with the other module migration versions?
- Does the recurring-rule `runDue` publish any events? If it does, are they stamped with the request or job id? The new tests check only audit rows for HTTP runs and job runs.
- Should the /events?requestId= ordering match the newest-first order of the other event lists?

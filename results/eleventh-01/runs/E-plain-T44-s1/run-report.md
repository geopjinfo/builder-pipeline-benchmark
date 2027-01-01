# Run E-plain-T44-s1

Arm E-plain (builder-pipeline-plain) · task T44 (observability-audit) · seed 1 · manifest 1ee39306c0a9dca0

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
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 34 | record.json turns |
| Wall time (agent) | 6.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 68 / 22619 / 2586553 / 98365 | record.json tokens |
| Cost | $0.88 | record.json costUsd (harness transcript) |
| Diff | +377 −80 in 39 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/api/plugins/metrics.ts, src/api/plugins/request-log.ts, src/modules/accounts/service.ts, src/modules/counterparties/service.ts, src/modules/index.ts, src/modules/invoices/service.ts, src/modules/payments/service.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/transfers/service.ts, src/modules/webhooks/index.ts, src/modules/webhooks/migration.ts, src/modules/webhooks/routes.ts; forbidden touched: src/modules/webhooks/migration.ts; patch size ratio 2.91 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests); test/core/core.test.ts (7 to 7 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 2 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 33 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.88 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.77 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/cli/cli.test.ts; test/client/accounts.test.ts; test/modules/webhooks.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 0 | record.json agentCommits |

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

Summary: The change covers all four findings with a consistent requestId thread through the log, error bodies, audit rows, events, webhook deliveries, client and CLI, and the tests quote the expected behaviour closely. The remaining issues are minor: a missing x-request-id header for legacy null-id events, job and HTTP-run events not asserted, an unchecked hard-coded migration version, and unbounded raw-URL labels for unmatched routes.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Delivery omits x-request-id when the event has no request id | `if (event.requestId !== null) {
      headers['x-request-id'] = event.requestId;
    }` | The task says every delivery sends the header. Events stored before migration 103 have a null request_id, and a pending one dispatched after upgrade goes out without the header. New events always carry an id, so this only affects the backlog, but the behaviour differs from what was specified and no test or doc mentions it. |
| P2 | Events written by a job are not asserted to carry the job id | `const rows = app.audit.list({ requestId: job.job.id, limit: 10, offset: 0 });` | The finding names both audit rows and events written during a job. The job test only checks audit rows. The due-rules HTTP test also checks audit only. The event stamping for job runs and HTTP runs (for example whether runDue-created entries publish events with the id) is not exercised. |
| P2 | Hard-coded migration version 19 for the webhook module | `export const deliveryRequestIdMigration: Migration = {
  version: 19,` | Module migrations are numbered per module and the list is sorted by version. If 19 is already taken by a later module (attachments, notes, jobs) the sort and runner behaviour is ambiguous. On an existing database whose applied maximum is above 19, a lower new version may be skipped or rejected, depending on the runner. The diff does not show how the runner treats a late-inserted lower version. |
| P2 | Unmatched routes use the raw URL, query string included, in logs and metrics | `return request.routeOptions.url ?? request.url;` | The spec allows the raw URL for unmatched routes, but request.url includes the query string. Each scanner path or query makes a new log line shape and a new metrics series, which is the cardinality problem finding 1 complains about. The metrics label was already like this, and it is now shared with the log. |
| nit | Empty or invalid caller-supplied request id is passed through | `return value;
}
...
const requestId = suppliedRequestId(headers) ?? randomUUID();` | `??` does not catch an empty string, so the client sends an empty x-request-id. The server will replace an invalid id, and then ClientError.requestId no longer equals the server's error.requestId. |

Acceptance points:

- met: F1: every request (200, 401, 403, 400, 404, public routes) leaves exactly one `request completed` line at info through the project logger, with requestId, method, route, statusCode, durationMs, actorId (request-log.ts: `logger.info('request completed', { requestId: request.id, method: request.method, route: routeTemplate(request), statusCode: reply.statusCode, durationMs: Math.round(reply.elapsedTime), actorId: request.actor?.id ?? 'anonymous' })`; the old debug hook is removed from app.ts; test 'logs one info line per request with the route template, status and actor' covers 404, 401, 403, 400, unknown route, /health and /metrics)
- met: F1: actorId is the API key id, including on a 403, and `anonymous` without a valid key (auth.ts moves `request.apiKey = key; request.actor = {...}` before `authorize(...)`, so a refused request still has an actor; the test expects `['/accounts','403',viewer.key.id]` and `['/accounts','401','anonymous']`)
- met: F1: route is the template, raw URL only when no route matched (`return request.routeOptions.url ?? request.url;` and the test expecting `/accounts/:id` and `/nowhere/1`)
- met: F1: every error body carries error.requestId equal to the x-request-id header, rest unchanged (error-handler.ts `withRequestId(body, requestId)` used in both setErrorHandler and setNotFoundHandler; test 'puts the request id in every error body' uses deepEqual on the full body and compares against the header)
- met: F1: the documented metrics route serves the exposition format without a key, counting by route template (app.ts `registerMetrics(app);`, metrics.ts `const route = routeTemplate(request);`, test 'counts the templated route of an unknown id in the metrics' matches `route="/accounts/:id"`)
- met: F2: every domain event carries requestId in lists, per entity and republish (DomainEvent.requestId, `columns` includes request_id, publish takes `requestId` as a required argument so every caller had to change; test checks /events/for/account/:id and republish return 'req-a')
- met: F2: audit rows and events written by a background job carry the job id (recurring-rules/jobs.ts `runDue(asOf, {...}, job.jobId)`, webhooks/jobs.ts `dispatchPending(..., job.jobId)`; the test checks audit rows by job id for both jobs. Events written by a job are not asserted.)
- met: F2: GET /audit and GET /events accept a requestId filter (`requestId: z.string().trim().min(1).max(128).optional()` in both routes, `where.push('request_id = ?')`, `events.forRequest(...)`; test uses ?requestId=req-a and req-zzz)
- met: F2: a run started over HTTP stamps everything it writes with that request's id (test 'stamps what a due-rules run writes with that request id' finds 'recurring-rule.materialized' under ?requestId=run-1 (audit only; events not asserted))
- met: F3: every delivery (ping, failed) sends x-request-id and x-ledger-delivery, repeats requestId in the signed body, and the delivery record carries requestId (service.ts `'x-ledger-delivery': delivery.id`, `headers['x-request-id'] = event.requestId` (only when non-null), `requestId: event.requestId` in the body, createDelivery stores request_id; the webhook test covers the failed delivery and the ping and recomputes the HMAC over the sent body)
- met: F4: client sends x-request-id on every call (fresh UUID unless supplied) and a failed call raises ClientError with requestId (http.ts `const requestId = suppliedRequestId(headers) ?? randomUUID(); headers['x-request-id'] = requestId;` and `new ClientError(..., error?.details, requestId)`; client test checks fresh, supplied and network-path ids)
- met: F4: the CLI prints requestId inside the error object (cli/main.ts `details: error.details, requestId: error.requestId`; cli test `assert.match(error.requestId, /^[0-9a-f-]{36}$/)`)
- met: Docs kept in step; existing tests updated only where they asserted the old behaviour (README, CONVENTIONS §3 and the OpenAPI document updated; metrics.test.ts drops its own registerMetrics call because the app now registers it; core.test.ts updated for the new publish signature)

Questions a reviewer would ask:

- How does the migration runner treat version 19 relative to the versions already used by attachments, notes and jobs, and on a database that has already applied higher versions?
- Should a delivery of a pre-migration event with a null request id send no x-request-id, or some placeholder?
- Do events published inside runDue (or by services it calls) receive the job id or the HTTP request id? Which test shows it?
- Is the unbounded raw-URL fallback acceptable for the metrics labels on unmatched routes?

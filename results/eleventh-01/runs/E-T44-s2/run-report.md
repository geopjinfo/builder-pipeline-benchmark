# Run E-T44-s2

Arm E (builder-pipeline) · task T44 (observability-audit) · seed 2 · manifest 0b36449c0faae4f5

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
| Turns | 28 | record.json turns |
| Wall time (agent) | 4.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 54 / 22772 / 2178889 / 105257 | record.json tokens |
| Cost | $0.87 | record.json costUsd (harness transcript) |
| Diff | +365 −36 in 27 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/modules/index.ts, src/modules/webhooks/index.ts, src/modules/webhooks/migration.ts, src/modules/webhooks/routes.ts, src/shared/index.ts, src/shared/request-context.ts; forbidden touched: src/modules/webhooks/migration.ts; patch size ratio 2.55 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 26 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.87 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.71 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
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

Summary: The change meets all four findings: one info-level `request completed` line per request with a templated route and actor, `error.requestId` in every error body, request-id stamping of audit rows and events (with job ids for background work), the webhook headers and signed body, and client and CLI propagation. The tests cover each of these. The remaining issues are minor: deliveries of events with no recorded request id omit the header, the OpenAPI parameter for /events is not shown being added, and the out-of-order migration version needs confirming.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Deliveries of events without a requestId omit `x-request-id` | `+    if (event.requestId) {
+      headers['x-request-id'] = event.requestId;
+    }` | The task says every delivery sends `x-request-id`. Events written before the migration, or published outside any request or job context, have a null `requestId`. Their deliveries silently go without the header and with `requestId: null` in the signed body. That is defensible for legacy rows, but the change neither documents it nor tests it. |
| P2 | OpenAPI document gains the `requestId` filter only for /audit in this diff | `+        { name: 'requestId', in: 'query', description: 'Only rows written by this request or background job', schema: { type: 'string' } },` | `GET /events` also accepts `requestId` now (`requestId: z.string().trim().min(1).max(128).optional()` in events.ts), but the diff shows no matching parameter for /events in document.ts. The delivery and event schemas are not shown gaining `requestId` either. If the OpenAPI document is meant to be the contract, it is now out of step with the routes. |
| nit | `forRequest` is unbounded while the other event listings are capped at 1000 | `+    let rows = query.requestId
+      ? options.events.forRequest(query.requestId).reverse()` | `recent(1000)` and `unpublished(1000)` cap the in-memory list. A job or request id that wrote very many events loads them all before paging. Practically small, but the filter could be pushed into SQL with limit/offset. |
| nit | Test builds the job handler context with `db: undefined as never` | `+    registerJobHandlers(queue, { db: undefined as never, clock, logger: silentLogger, repos: app.repos, ...` | The cast hides the real dependency. It works only because the materialize handler never touches `db`, so the test would break confusingly if that changed. |

Acceptance points:

- met: Every request (200, 400, 401, 403, 404, public routes) leaves exactly one `request completed` line at info level, through the project logger, as key=value fields (`logger.info('request completed', { requestId: request.id, method: request.method, route: ..., statusCode: reply.statusCode, durationMs: Math.round(reply.elapsedTime), actorId: ... })` replaces `logger.debug(...)`. The traceability test 'logs exactly one info line per request' covers 404, 400, 401 (missing and bad key), 403, /health, /metrics and an unknown route, and asserts `/ INFO\s+request completed /` and `lines.length === 1`.)
- met: `route` is the template (e.g. /accounts/:id); the raw URL only when no route matched (`route: request.routeOptions.url ?? request.url`; the test asserts `/accounts/:id` for a 404 on an id and `/nothing/here` for an unknown route.)
- met: `actorId` is the API key id, or `anonymous` when the request carried no valid key (`actorId: request.actor?.id ?? 'anonymous'`. auth.ts now sets `request.actor` before `authorize(...)` so a 403 is attributed: `// Identify the caller before the permission check so a refused (403) request is still logged with its key.` The test checks the viewer key id on the 403 and `anonymous` on the 401s.)
- met: Every error body carries `error.requestId` equal to the `x-request-id` header, rest of the body unchanged (`body.error.requestId = request.id;` in the error handler and `requestId: request.id` in the not-found handler. Test 'puts the request id in every error body' covers 401, 404 and malformed JSON, and a caller-supplied id (`abc-123`).)
- met: The documented metrics route serves the exposition format without a key, counting by route template (`registerMetrics(app);` added to buildApp; the test removes its own `registerMetrics(app)` call; new test asserts `/route="\/accounts\/:id",status="4xx"\} 1/` on an unauthenticated GET /metrics.)
- met: Every domain event carries `requestId` wherever events are read (lists, per entity, republished) (`request_id` column via `eventsRequestIdMigration`, `requestId: row.request_id` in `toEvent`, and `columns` includes `request_id`. The test checks `events.data[0].requestId`, the per-entity list and the republish reply.)
- met: Audit rows and events written during a background job carry the job id as `requestId`, with the existing job actor (`runWithRequestId(job.id, () => registration.handler(job.payload, context))` plus the `currentRequestId()` fallbacks in audit.ts and events.ts. Test 'stamps rows written by a background job' asserts `row.actorKind === 'job' && row.requestId === job.id`.)
- met: `GET /audit` and `GET /events` accept a `requestId` query parameter and return only that request's or job's rows (`requestId: z.string().trim().min(1).max(128).optional()` in both query schemas; `where.push('request_id = ?')` in `AuditLog.list`; `options.events.forRequest(query.requestId)`. Test filters `req-a`, checks one row each and `?requestId=none` returns zero.)
- met: A run started over HTTP (due-rules run) stamps everything it writes with that request's id (`app.addHook('onRequest', (request, _reply, done) => runWithRequestId(request.id, done))`; test 'stamps what an HTTP due-rules run writes' asserts every row of `run-1` has `requestId === 'run-1'` and that there is at least one.)
- met: Every delivery (incl. ping and failed) sends `x-request-id` and `x-ledger-delivery`, repeats `requestId` in the signed body, and the delivery record carries `requestId` (`'x-ledger-delivery': delivery.id`, `headers['x-request-id'] = event.requestId`, `requestId: event.requestId` in the body, and `createDelivery(..., event.requestId)`. Test covers a normal, a ping and a failed delivery: `assert.deepEqual(sent.map(r => r.headers['x-request-id']), ['req-w','req-ping','req-f'])`. Header is omitted when the event has a null requestId; see the P2 finding.)
- met: The signature covers the body as sent (`signPayload(hook.secret, timestamp, body)` uses the same `body` string that now includes `requestId`; the test recomputes the HMAC from `request.body` and compares.)
- met: Client sends `x-request-id` on every call, a fresh UUID unless the caller supplies the header (`const requestId = supplied ? headers[supplied]! : randomUUID(); ... headers['x-request-id'] = requestId;` with case-insensitive detection and normalisation. The test shows distinct UUIDs across calls and `X-Request-Id: mine-1` honoured and logged by the server.)
- met: A failed call raises the usual client error with `requestId` equal to the id of that call (HTTP and network failure) (`new ClientError(response.status, ..., error?.details, requestId)` and `new ClientError(0, 'network_error', ..., undefined, requestId)`; the test asserts `errors.map(e => e.requestId)` deepEquals the ids seen by the fetch spy.)
- met: CLI prints `requestId` inside the `error` object of its failure output (`{ error: { status, code, message, details, requestId: error.requestId } }`; the test parses stderr and finds `printed.error.requestId` in the server log.)
- met: Existing tests kept or updated, docs in step, tests added for the four findings (metrics.test.ts drops its manual `registerMetrics`; new test/api/traceability.test.ts covers all four findings; README, ARCHITECTURE, ERROR_CODES and the OpenAPI error schema and audit parameter were updated. See the P2 finding on the /events OpenAPI parameter.)

Questions a reviewer would ask:

- The new migration uses `version: 40` and is listed after `webhooksMigration` in moduleMigrations. Is 40 unused by the attachments, notes and jobs migrations? Does the runner apply a lower-numbered migration to a database whose schema_migrations already holds higher versions (the 100+ core ones)?
- Does anything outside buildApp (for example the server entry point) still call `registerMetrics(app)`? Registering it twice would fail with a duplicate route.
- If a caller supplies an `x-request-id` the server rejects (outside `_.:-`, over 128 characters), the server generates its own, but the client error carries the caller's id. Is that mismatch acceptable, or should the client read the id from the response header or error body?
- Should deliveries for pre-migration events, or events published outside any request or job context, still send an `x-request-id` (for example the delivery id) instead of omitting the header?
- Why register the AsyncLocalStorage context in an `onRequest` hook ahead of the auth hooks, rather than passing `request.id` explicitly to the services? Is the context guaranteed to survive every async boundary (for example the idempotency replay path)?

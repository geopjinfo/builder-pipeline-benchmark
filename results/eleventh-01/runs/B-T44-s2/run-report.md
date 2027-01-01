# Run B-T44-s2

Arm B (plain) · task T44 (observability-audit) · seed 2 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 15/15 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 441/441 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 25 | record.json turns |
| Wall time (agent) | 6.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 48 / 22175 / 1622924 / 94356 | record.json tokens |
| Cost | $0.76 | record.json costUsd (harness transcript) |
| Diff | +436 −70 in 37 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/api/plugins/metrics.ts, src/api/plugins/request-id.ts, src/modules/accounts/service.ts, src/modules/counterparties/service.ts, src/modules/index.ts, src/modules/invoices/service.ts, src/modules/payments/service.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/transfers/service.ts, src/modules/webhooks/index.ts, src/modules/webhooks/migration.ts, src/modules/webhooks/routes.ts; forbidden touched: src/modules/webhooks/migration.ts; patch size ratio 3.22 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 2 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 24 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.76 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.57 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Trace requests through logs, rows, webhooks, client and CLI by request id | record.json agentCommits |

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

Summary: The change threads the request id through the logs, error bodies, audit and event rows, webhook deliveries, the client and the CLI. Its core paths are implemented correctly and tested, but it leaves gaps: a raw-URL metrics label on the now-public /metrics route, an optional webhook header, a defaulted-null publish parameter, and untested job and run-due events. Whether the untouched job handlers and modules are stamped can't be confirmed from the diff.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Metrics label for unmatched routes is the raw URL on a now-public endpoint | ``return request.is404 ? request.url : (request.routeOptions.url ?? request.url);` and, in metrics.ts, `const route = routeOf(request);`` | The metrics hook now uses the same helper as the log line, so every unknown path, including its query string, becomes its own series. The metrics plugin is now live, so unauthenticated path scanning can grow the metrics map without bound, which also contradicts 'counting by route template'. The raw URL is wanted in the log line only. Metrics should use a fixed bucket such as `unmatched`, unless RequestMetrics already caps series (not visible in the diff). |
| P2 | Webhook `x-request-id` header is skipped when the event has no request id | ``if (event.requestId !== null) {
      headers['x-request-id'] = event.requestId;
    }`` | The task says every delivery sends the header. Events published before the migration, and any call site that relies on the default null, get a delivery with no header and no fallback. That is silently incomplete rather than failing. |
| P2 | `requestId` defaults to null on publish, so a missed call site compiles | ``publish(name: string, entityType: string, entityId: string, payload: unknown, requestId: string \| null = null): DomainEvent {`` | A publisher that is not updated still type-checks and writes an unstamped event. Only seven services are changed in the diff, and only two job handlers. A required parameter would make the compiler list every remaining site. |
| P2 | Event list order differs when filtering by request id | ``byRequestId(requestId: string): DomainEvent[] { ... ORDER BY occurred_at, rowid`  vs  `recent`: `ORDER BY occurred_at DESC, id LIMIT ?`` | GET /events is documented as 'newest first'. With `requestId` the result comes oldest first, and it is not capped like the other branches. This is an unannounced change in the reply shape between filter combinations. |
| P2 | Client keeps an empty caller-supplied id | ``...find(([name]) => name.toLowerCase() === 'x-request-id')?.[1] ?? randomUUID();`` | `??` does not replace an empty string, so the client sends `x-request-id: ''`. The server then generates its own id, and `ClientError.requestId` (`''`) no longer matches the server's id. The same mismatch happens whenever the server rejects the supplied id as invalid, since the client never reads the response header or `error.requestId`. |
| P2 | Tests do not cover events written by a job or by a due-rules run | ``assert.ok(audit.json().data.every((row: { action: string }) => row.action === 'recurring-rule.materialized'));`` | Finding 2 requires events, as well as audit rows, to carry the job or request id. The job test and the run-due test check audit rows only. Nothing proves that events published inside `runDue` or `dispatchPending` are stamped, or that other job handlers are. |
| nit | Over-long wrapped line in CONVENTIONS | ``publishes a domain event (`deps.events.publish`) named `<entity>.<verb>`. Transitions publish `<entity>.<status>`. Both take the request id (the job id in a`` | The edit joins the old sentence and the new one on a single long line and breaks the wrap used elsewhere in the document. |

Acceptance points:

- met: Every request (401, 403, 400, 404, public routes) leaves exactly one `request completed` line at info level, written through the project logger (app.ts `logger.info('request completed', {` in the `onResponse` hook; test 'writes one info line per request...' covers 404, 401, 403, 400, unknown route, /health and /metrics, and asserts 7 lines each matching ` INFO  request completed `)
- met: Line fields are requestId, method, route, statusCode, durationMs (number), actorId (key id or `anonymous`) (`requestId: request.id, method: request.method, route: routeOf(request), statusCode: reply.statusCode, durationMs: Math.round(reply.elapsedTime), actorId: request.actor?.id ?? 'anonymous'`. auth.ts now sets `request.actor` before `authorize(...)`, so a 403 carries the key id; the test checks viewer.key.id on the 403)
- met: `route` is the route template, and the raw URL only when no route matched (`routeOf`: `request.is404 ? request.url : (request.routeOptions.url ?? request.url)`; the test expects '/accounts/:id' and '/nowhere', and checks the id is absent from the log)
- met: Every error body carries `error.requestId` equal to the `x-request-id` header, with the rest unchanged (`body.error.requestId = request.id;` in the error handler; `requestId: request.id` in the not-found handler; test 'carries the request id in every error body' covers 401, 404 (entity), 404 (route), 400. Rate-limit and body-parse errors are not shown)
- met: The documented metrics route serves the exposition format without a key, counting by route template (`registerMetrics(app);` added to buildApp; test asserts `route="/accounts/:id",status="4xx"} 1` from an unauthenticated GET /metrics)
- met: Every domain event carries `requestId` wherever events are read (lists, per entity, republish) (`requestId` added to `DomainEvent`, `columns` and `toEvent`; every `events.publish(..., requestId)` in the accounts, counterparties, invoices, payments, reconciliations, recurring-rules and transfers services; test checks the list, /events/for/account/:id and republish)
- met: Audit rows and events written in a background job carry the job id as `requestId`, with the job actor unchanged (`runDue(asOf, { kind: 'job', ... }, job.jobId)` and `dispatchPending(..., job.jobId)`. Only these two job handlers are changed; the test checks audit rows only, not events)
- met: `GET /audit` and `GET /events` accept a `requestId` query parameter and return only that request's or job's rows (`requestId: z.string().trim().min(1).max(128).optional()` in both routes; `where.push('request_id = ?')`; `events.byRequestId`; test checks 'req-a' and 'nope')
- met: A run started over HTTP stamps everything it writes with that request's id (Test 'stamps what a due-rules run writes...' asserts audit rows only. No change to `runDue` event publishing appears in the diff)
- NOT met: Every delivery (including ping and failed) sends `x-request-id` and `x-ledger-delivery` (`'x-ledger-delivery': delivery.id` is always sent, but `if (event.requestId !== null) { headers['x-request-id'] = event.requestId; }` omits the header for events with a null request id)
- met: The signed body repeats `requestId`, the signature covers the body as sent, and the delivery record carries `requestId` (`body = JSON.stringify({ ..., requestId: event.requestId })` signed by `signPayload(hook.secret, timestamp, body)`; `createDelivery(..., event.requestId)`; the test recomputes the HMAC and checks `deliveries.json().data[0].requestId`)
- met: Client sends `x-request-id` on every call (fresh UUID unless supplied), the server keeps it, a failed call raises ClientError with `requestId` (http.ts `?? randomUUID()` and `headers['x-request-id'] = requestId`; `new ClientError(..., error?.details, requestId)`; tests 'sends a fresh id per call...', 'keeps a caller supplied id...', 'sets the id on a network error')
- met: The CLI prints `requestId` inside the `error` object of its failure output (`details: error.details, requestId: error.requestId` in cli/main.ts; test compares the printed id with the id the spy saw)
- met: Existing tests kept or updated, docs in step, tests added for the four findings (metrics.test.ts drops its own `registerMetrics(app)`; README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and OpenAPI params updated; new tracing.test.ts and request-id.test.ts)

Questions a reviewer would ask:

- Do any job handlers other than recurring.materialize and webhooks.dispatch write audit rows or events (payment settling, overdue marking, idempotency purge)? Do they still pass `null` as the request id?
- Do modules not touched in the diff (notes, attachments, exchange rates, and so on) publish events? If so, why do they not need the request id?
- Does `runDue` publish any events? If it does, are they stamped with the HTTP request id? The test only looks at audit rows.
- Do the rate limiter's 429 and the body-parse and content-type 400 replies go through the error handler, so that they carry `error.requestId`?
- Does RequestMetrics bound the number of route labels it keeps? What label should an unmatched route have?
- Why is the webhook `x-request-id` header optional when the event has a null request id, given the task says every delivery sends it?

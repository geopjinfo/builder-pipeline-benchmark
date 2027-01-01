# Run B-T44-s5

Arm B (plain) · task T44 (observability-audit) · seed 5 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 15/15 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 437/437 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 25 | record.json turns |
| Wall time (agent) | 5.8 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 48 / 19037 / 1467220 / 83643 | record.json tokens |
| Cost | $0.67 | record.json costUsd (harness transcript) |
| Diff | +363 −62 in 32 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/core/trace-migration.ts, src/modules/accounts/service.ts, src/modules/counterparties/service.ts, src/modules/invoices/service.ts, src/modules/payments/service.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/transfers/service.ts, src/modules/webhooks/routes.ts; forbidden touched: none; patch size ratio 2.71 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 24 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.67 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.51 | transcript, by parent_tool_use_id |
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

Summary: The change meets all four findings: the info log line, `error.requestId`, request and job ids on events, audit rows and deliveries, the delivery headers, and client and CLI propagation. It is backed by focused tests, and the hidden tests pass. The remaining risks are minor: a null-defaulted `publish` parameter that can hide missed call sites, public-route actor and raw-URL edge cases, an ordering inconsistency on the requestId event filter, and tests that do not pin template-based metrics.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Defaulted requestId on publish lets a missed publisher silently write null | `publish(name: string, entityType: string, entityId: string, payload: unknown, requestId: string \| null = null): DomainEvent {` | The task says every event carries the id of the request that published it. With a default of null the compiler cannot flag a call site that was not updated, and the diff only touches seven service files. A publisher elsewhere (for example inside runDue, the webhooks or entries modules) would produce events with null requestId, which would then be excluded from `/events?requestId=`. |
| P2 | Public routes called with a valid key are logged as anonymous | `const key = authenticate(options.apiKeys, readHeader(request));
+    request.actor = { kind: 'api-key', id: key.id };` | actor is only set after authenticate runs, and public routes return before that. The spec says `anonymous` when the request carried no valid key, so `GET /health` with a valid key logs `actorId=anonymous` although the request did carry one. |
| P2 | Unmatched-route label uses the raw URL including the query string | `route: request.routeOptions.url ?? request.url,` | The spec allows the raw URL when no route matched, but `request.url` includes the query string. Scanner traffic therefore writes unbounded line shapes and any query-string secrets into the info log. If the metrics plugin uses the same fallback, it also gets unbounded label cardinality. |
| P2 | requestId filter returns events oldest-first on a 'newest first' endpoint | ``SELECT ${columns} FROM domain_events WHERE request_id = ? ORDER BY occurred_at, rowid`` | The endpoint is documented as `summary: 'Outbox events, newest first'` and `recent()` orders `occurred_at DESC`. The requestId branch is the only path where the order flips. The new test only checks a single row, so it would not notice. |
| P2 | Deliveries of events without a request id carry no x-request-id header | `if (event.requestId !== null) {
      headers['x-request-id'] = event.requestId;
    }` | The spec asks that every delivery send the header. Events written before migration 103 (or by any publisher that passes null) go out without it, and the body signs `requestId: null`. Nothing documents or tests this case. |
| P2 | Metrics test does not pin counting by route template | `assert.match(metrics.body, /ledger_requests_total\{method="GET",route="\/accounts",status="4xx"\} 1/);` | `/accounts` has no parameter, so the assertion passes whether the plugin keys by template or by URL. The one requirement added for metrics in the task, counting by template, is not exercised by any added test. Likewise no test shows an event stamped with a job id. |
| nit | Migration is an untyped object in a new file, unlike its siblings | `export const traceMigration = {
  version: 103,` | The other core migrations (`auditMigration`, `eventsMigration`) live with their tables and are typed. This one is an untyped literal, and it also adds an index on audit_log from the events file's domain. |
| nit | Documentation line left unwrapped | `the subscribed webhooks with an HMAC signature, records a delivery row, and marks the event published. Each delivery carries `x-request-id` (the request that pu` | The appended text makes the line much longer than the 120-column wrap the rest of ARCHITECTURE.md follows. |

Acceptance points:

- met: Every request (401, 403, 400, 404, public routes) leaves exactly one `request completed` line at info level, written through the project logger as key=value fields (`logger.info('request completed', {` replaces `logger.debug(`. The tests 'logs one info line per request with the route template and the actor' and 'logs refused, malformed, unknown and public requests' assert 5 lines with statuses [401, 403, 400, 404, 200] and parse them as key=value.)
- met: Fields are requestId, method, route, statusCode, durationMs (number), actorId (`requestId: request.id, method: request.method, route: ..., statusCode: reply.statusCode, durationMs: Math.round(reply.elapsedTime), actorId: request.actor?.id ?? 'anonymous'`. The test asserts `deepEqual(Object.keys(line!), ['requestId','method','route','statusCode','durationMs','actorId'])` and `typeof line!.durationMs === 'number'`.)
- met: route is the route template; the raw URL only when no route matched (`route: request.routeOptions.url ?? request.url`. The tests assert `/accounts/:id` for a lookup by id and `/nowhere/123` for an unknown route.)
- met: actorId is the API key id, or `anonymous` when the request carried no valid key (auth.ts moves `request.actor = { kind: 'api-key', id: key.id };` before `authorize(...)`, so a 403 carries the key id. The test asserts ['anonymous', viewer.key.id, keyId, keyId, 'anonymous']. Gap: a public route called with a valid key is logged as anonymous (see findings).)
- met: Every error body carries error.requestId equal to the x-request-id response header, rest of body unchanged (`body.error.requestId = request.id;` in the error handler and `requestId: request.id` in the not-found handler. The test asserts `deepEqual(unauthorized.json(), { error: { code: 'unauthorized', message: 'Missing x-api-key header', requestId: 'req-2' } })` and `missing.json().error.requestId === missing.headers['x-request-id']`. Error bodies built outside these two handlers are not visible in the diff.)
- met: The documented metrics route serves the exposition format without a key, counting by route template (`registerMetrics(app);` added to buildApp and removed from test/api/metrics.test.ts. The tracing test gets 200 with no key and matches `ledger_requests_total{method="GET",route="/accounts",...} 1`. Counting by template is not pinned: /accounts has no id.)
- met: Every domain event carries requestId wherever read (lists, per entity, republished) (`requestId: string | null` on DomainEvent, `request_id` in `columns` and `toEvent`, and `publish(..., requestId)` at every call site in the diffed services. The test asserts requestId on the filtered list, on `/events/for/account/:id` and on the republish reply.)
- met: Audit rows and events written by a background job carry the job id as requestId, with the job actor unchanged (`runDue(asOf, { kind: 'job', id: materializeJobType }, job.jobId)` and `dispatchPending(..., { kind: 'job', id: dispatchJobType }, job.jobId)`. The test 'stamps rows written by a job with the job id' asserts actorKind 'job', actorId 'recurring.materialize' and a `webhook.dispatched` row under the job id. No test shows an event stamped with a job id.)
- met: GET /audit and GET /events accept a requestId query parameter and return only that request's or job's rows (`requestId: z.string().trim().min(1).max(128).optional()` in both routes, `where.push('request_id = ?')` in AuditLog.list and `byRequestId` in EventOutbox. Tests: '/events?requestId=req-a' and '/audit?requestId=req-a'.)
- met: A run started over HTTP stamps everything it writes with that request's id (The test 'stamps an HTTP due-rules run with the request id' asserts the `recurring-rule.materialized` audit row under 'req-run'. The diff does not show whether runDue publishes events or whether they are stamped.)
- met: Every delivery, including ping and failed ones, sends x-request-id and x-ledger-delivery (`'x-ledger-delivery': delivery.id,` and `headers['x-request-id'] = event.requestId;`. `ping(id, request.id)` stamps the ping. The test uses a transport returning 500 and asserts both headers on a regular and a ping delivery. The x-request-id header is skipped when event.requestId is null.)
- met: requestId is repeated in the signed body, the delivery record carries requestId, and the signature covers the body as sent (`... occurredAt: event.occurredAt, requestId: event.requestId }` in the body, `requestId` on WebhookDelivery and in `deliveryColumns`. The test recomputes the HMAC over `${timestamp}.${delivered.body}` and compares it to the signature header, and asserts `ping.json().requestId === 'req-p'`.)
- met: Client sends x-request-id on every call (fresh UUID unless supplied); failed call raises ClientError with requestId; CLI prints requestId inside error (`const requestId = requestIdOf(headers) ?? randomUUID();`, `ClientError(..., error?.details, requestId)`, and `details: error.details, requestId: error.requestId` in the CLI. Tests: 'sends a fresh request id per call and raises it on failure', 'keeps a caller-supplied request id', 'prints the request id in the CLI failure output'.)
- met: Existing tests kept, tests updated only where they asserted old behaviour, docs kept in step, tests added for the four findings (The only edited existing test is metrics.test.ts (drops the manual `registerMetrics(app)`). README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and the OpenAPI parameters and error schema are updated. test/api/tracing.test.ts covers all four findings.)

Questions a reviewer would ask:

- Are there error bodies built outside the error handler and the not-found handler (the rate limiter's 429, any direct `reply.send` in auth) that now lack `error.requestId`?
- Do runDue, the webhooks module and any other module outside this diff publish events, and do they pass the request or job id? The default `= null` hides a miss.
- Does the existing metrics plugin key its counters by `routeOptions.url`? No test uses a route with an id.
- Should `actorId` be the key id on public routes when a valid key is sent?
- If a caller supplies an x-request-id the server rejects and replaces, `ClientError.requestId` holds the client's value while the server logged another. Is that intended?
- Is delivering legacy or null-requestId events without an `x-request-id` header intended?

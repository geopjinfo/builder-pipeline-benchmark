# Run E-T44-s4

Arm E (builder-pipeline) · task T44 (observability-audit) · seed 4 · manifest 0b36449c0faae4f5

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
| Turns | 32 | record.json turns |
| Wall time (agent) | 7.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 60 / 28077 / 2638076 / 110330 | record.json tokens |
| Cost | $0.99 | record.json costUsd (harness transcript) |
| Diff | +408 −48 in 28 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/api/plugins/request-id.ts, src/modules/index.ts, src/modules/webhooks/index.ts, src/modules/webhooks/migration.ts, src/modules/webhooks/routes.ts, src/shared/request-context.ts; forbidden touched: src/modules/webhooks/migration.ts; patch size ratio 2.9 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 2 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 30 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.99 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.81 | transcript, by parent_tool_use_id |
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

Summary: The change meets all four findings in the task as tested: the info log with route template and actor, `error.requestId`, event and audit stamping with filters, webhook headers and signed body, and client and CLI trace ids. The main risk is that event stamping depends on AsyncLocalStorage entered in `onRequest`, which may not survive body parsing over a real socket and is only tested through `inject`; job-written events and the dispatch job are also untested.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Request-id context may be lost after body parsing over a real HTTP connection, and only inject-based tests exist | ``app.addHook('onRequest', (request, reply, done) => {
    reply.header(requestIdHeader, request.id);
    runWithRequestId(request.id, done);
  });` and `request` | Domain events get their id only from AsyncLocalStorage. Fastify continues to validation and the handler from the socket's 'end' event after a body is read. That callback can run outside the store entered in onRequest, which is a known pitfall for this pattern. The tests use `app.inject` and never POST a body over a real socket, so a POST that publishes an event could write `request_id` NULL in production without any test noticing. I could not run this. If it holds, it breaks finding 2 for exactly the write requests that matter. A safer shape is to enter the store in a later hook (preValidation or preHandler) or to pass `request.id` explicitly into the services. |
| P2 | Legacy and context-less events are attributed to the dispatching request, and the header is silently dropped when no id exists | ``const requestId = event.requestId ?? fallbackRequestId;` and `if (requestId !== null) {
      headers['x-request-id'] = requestId;
    }`` | For an event with no stored id, the signed body and the delivery record claim the dispatch request caused it, which is untrue. When both ids are null, the delivery goes out without `x-request-id`, although the task says every delivery sends it. The comment explains the choice, but it is a behaviour the task did not specify. |
| P2 | Tests do not cover events written by a job, events from the HTTP due-rules run, the dispatch job, or any 5xx path | ``assert.ok(rows.every((r) => r.actorKind === 'job' && r.actorId === 'recurring.materialize'));`` | The job test only reads audit rows. The spec requires events written inside jobs to carry the job id, and that relies on a separate code path (ALS in `EventOutbox.publish`). The `webhooks.dispatch` job change (`job.jobId`) is also untested. |
| P2 | The raw URL, query string included, is logged when no route matched | ``route: request.routeOptions.url ?? request.url,`` | The task allows the raw URL for unmatched routes, but `request.url` carries the query string. Query values on an arbitrary 404 end up in info logs, and every distinct URL is a new line shape. Using the path only would meet the spec with less exposure. |
| nit | An empty caller-supplied request-id header is not removed | ``const suppliedKey = Object.keys(headers).find((name) => name.toLowerCase() === 'x-request-id' && headers[name]);`` | If the caller passes `'X-Request-Id': ''`, `suppliedKey` is undefined, so the empty header is kept next to the generated `x-request-id`. The two can be merged into one malformed value on the wire. |
| nit | byRequestId is unbounded and paged in memory | ``byRequestId(requestId: string): DomainEvent[] {
    return queryAll<EventRow>(this.db, `SELECT ${columns} FROM domain_events WHERE request_id = ? ORDER BY occu` | A large job id could load every matching row before `slice`. This matches the existing `byName` pattern, so it is low priority. |

Acceptance points:

- met: Every request, including 401, 403, 400, 404 and public routes, leaves exactly one `request completed` line at info through the project logger (`logger.info('request completed', {` in the onResponse hook in app.ts. Test 'logs refused, malformed, unknown and public requests too' asserts 6 lines for 6 requests, with statuses 401/401/403/400/404/200.)
- met: Log fields are requestId, method, route (template, raw URL only when no route matched), statusCode, durationMs (number), actorId (key id or `anonymous`) (`route: request.routeOptions.url ?? request.url,` and `actorId: request.actor?.id ?? 'anonymous',`. The first test asserts `route: '/accounts/:id'` and `actorId: keyId`. The auth.ts change sets `request.actor = ...` before `authorize(...)`, so a 403 is logged against the key.)
- met: Every error body carries error.requestId equal to the x-request-id header, rest of body unchanged (`withRequestId(appError.toBody(), request.id)` and the same wrapper on the not-found handler. Test 'puts the request id in every error body, equal to the response header' covers 401, 404 and 400.)
- met: The documented metrics route serves the exposition format without a key, counting by route template (`registerMetrics(app);` added in buildApp. Test 'serves /metrics without a key, counted by route template' asserts `ledger_requests_total{method="GET",route="/accounts/:id",status="4xx"} 1`. The old test's own `registerMetrics(app)` call was removed.)
- met: Every domain event carries requestId in lists, per entity and republished (`requestId: requestId ?? currentRequestId() ?? null,` and `request_id` added to `columns`. Test asserts the list, `/events/for/account/:id` and the republish reply all carry 'req-a'.)
- met: Audit rows and events written in a background job carry the job id as requestId, with the existing job actor (`runWithRequestId(job.id, () => registration.handler(...))` in queue.ts, and `job.jobId` passed in recurring/jobs.ts and webhooks/jobs.ts. The job test checks audit rows via `list({ requestId: job.id })`. Events written in a job are not asserted.)
- met: GET /audit and GET /events accept a requestId query parameter and return only that request's or job's rows (`requestId: z.string().trim().min(1).max(128).optional()` in both route schemas, `where.push('request_id = ?')` in audit.ts, and `byRequestId` in events.ts. Tests cover a match and an unknown id returning 0 rows.)
- met: A run started over HTTP (due-rules) stamps everything it writes with that request's id (Test 'stamps what a due-rules run writes with that request id' asserts every audit row for `requestId=run-1` and the presence of `recurring-rule.materialized`. Events from the run are not asserted.)
- met: Every delivery (ping and failed included) sends x-request-id and x-ledger-delivery, repeats requestId in the signed body, and the delivery record carries requestId (`'x-ledger-delivery': delivery.id`, `headers['x-request-id'] = requestId`, `requestId });` in the body, and `createDelivery(..., requestId)`. Tests 'sends the request id and the delivery id with every delivery' and 'carries the ids on a ping and on a failed delivery'. The header is omitted when `requestId === null` (see findings).)
- met: The signature covers the body as sent (`signPayload(hook.secret, timestamp, body)` uses the same `body` string that now includes requestId.)
- met: The client sends x-request-id on every call (fresh UUID unless supplied) and a failed call raises ClientError with requestId equal to that call's id (`const requestId = suppliedKey ? headers[suppliedKey]! : randomUUID();` and `throw new ClientError(..., error?.details, requestId)`. The network-error path passes it too. Tests assert a fresh UUID per call, a supplied 'X-Request-Id' kept, and the same id on the error.)
- met: The CLI prints requestId inside the `error` object of its failure output (`details: error.details, requestId: error.requestId } }` in cli/main.ts. Test asserts `printed.error.requestId` matches a UUID.)
- met: Existing tests kept, tests updated where they asserted old behaviour, docs kept in step, tests added for all four findings (The metrics test was adjusted, and README and ERROR_CODES.md were updated. Two new test files cover findings 1 to 4. Hidden tests 15/15, 0 regressions, typecheck true.)

Questions a reviewer would ask:

- Has the request-id stamping of events been checked over a real HTTP server with a JSON body (not `inject`)? Does `currentRequestId()` still return a value in the handler after body parsing?
- Should a delivery for an event with no stored request id claim the dispatching request's id, or carry none?
- Are the OpenAPI error and event schemas and any webhook documentation (headers, signed body, delivery record) updated for `requestId`, `x-ledger-delivery` and `error.requestId`? The diff only touches the query parameters and the README.
- Can an idempotent replay return a stored error body? If so, its `error.requestId` would differ from the replay's `x-request-id`.
- Does a caller-supplied `x-request-id` that the server rejects as invalid get replaced server-side? In that case the client's `ClientError.requestId` would not match the server's id.

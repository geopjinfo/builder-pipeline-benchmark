# Run E-plain-T44-s2

Arm E-plain (builder-pipeline-plain) · task T44 (observability-audit) · seed 2 · manifest 1ee39306c0a9dca0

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
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 29 | record.json turns |
| Wall time (agent) | 6.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 56 / 19851 / 1911198 / 90065 | record.json tokens |
| Cost | $0.75 | record.json costUsd (harness transcript) |
| Diff | +395 −61 in 33 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/core/request-trace.ts, src/modules/accounts/service.ts, src/modules/counterparties/service.ts, src/modules/invoices/service.ts, src/modules/payments/service.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/transfers/service.ts, src/modules/webhooks/routes.ts; forbidden touched: none; patch size ratio 2.9 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests) | grader.json visibleTestsEdited |
| Tests added | 3; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 2 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 28 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.75 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.62 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/cli/accounts.test.ts | grader.json visibleTestsExtended |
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

Summary: The change covers all four findings with a coherent design: a request-id column on events and deliveries, route-template logging with actor, an error-body requestId, and client and CLI propagation. The new tests assert most of the expected behaviour, and nothing in the diff breaks existing replies. The remaining risks are the null-defaulting `publish` signature, publishers and jobs not visible in the diff, thin coverage of the job paths, and the query string in the raw-URL fallback.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Event requestId silently defaults to null | `publish(name: string, entityType: string, entityId: string, payload: unknown, requestId: string \| null = null): DomainEvent {` | Requiring the stamp is the point of finding 2, but the default lets any publisher that forgets to pass it (or a future one) write an unlinked event with no compile error. Making the parameter required, with an explicit null for system-originated events, would let the typechecker find the call sites. |
| P2 | Raw-URL fallback for `route` includes the query string | `route: request.routeOptions.url ?? request.url,` | For an unmatched route the logged value is `request.url`, so `/nowhere?token=...` or `/nowhere/<id>?x=...` is logged whole. That leaks query content and gives each unknown URL its own line shape. The task allows the raw URL here, but the path without the query would satisfy it with less exposure. |
| P2 | Test coverage leaves the job and publisher paths thin | `const { job } = await queue.enqueue('recurring.materialize', { asOf: '2024-06-15' });` | Only the recurring job is tested for the job-id stamp. The webhooks.dispatch job change (`job.jobId`) has no test. No test asserts that events from the payment-settle path or other publishers carry the id, or that a valid key on a public route reports its key id as actorId. |
| nit | Empty caller-supplied request id is kept by the client | `const requestId = headerValue(headers, 'x-request-id') ?? randomUUID();` | `??` keeps an empty string. The server will probably replace it, so `ClientError.requestId` would then not match the server's id. Using `\|\|` or trimming would avoid that. |
| nit | Webhook x-request-id and body requestId depend on the event having one | `if (event.requestId !== null) {
      headers['x-request-id'] = event.requestId;
    }` | Events stored before migration 103 have a null requestId and get no header and `requestId: null` in the body. That is reasonable, but the README does not say so. |
| nit | byRequestId is unbounded while the other list paths are capped at 1000 | `byRequestId(requestId: string): DomainEvent[] {
    return queryAll<EventRow>(this.db, `SELECT ${columns} FROM domain_events WHERE request_id = ? ORDER BY occur` | The route paginates in memory after loading every matching row. A long-running job id could match many rows. Pushing limit and offset into the query would match how `/audit` filters in SQL. |

Acceptance points:

- met: Every request (401, 403, 400, 404, public) leaves exactly one info-level `request completed` line with requestId, method, route, statusCode, durationMs, actorId, written as key=value through the logger (`logger.info('request completed', { requestId: request.id, method: request.method, route: request.routeOptions.url ?? request.url, statusCode: reply.statusCode, durationMs: Math.round(reply.elapsedTime), actorId: request.actor?.id ?? 'anonymous' })`; test 'logs refused, malformed, unknown and public requests too' asserts the [401, 403, 400, 404, 200] rows and the key order.)
- met: route is the template, and the raw URL only when no route matched (`route: request.routeOptions.url ?? request.url`; test asserts '/accounts/:id' and '/nowhere/123'. The fallback carries the query string (see findings).)
- met: actorId is the API key id, or `anonymous` when there was no valid key, including on a 403 (auth.ts now sets `request.apiKey = key; request.actor = { kind: 'api-key', id: key.id };` before `authorize(...)`; new `publicActor` resolves a valid key on public routes; the test expects the viewer's key id on the 403.)
- met: Every error body carries error.requestId equal to the x-request-id header, rest of the body unchanged (`body.error.requestId = request.id;` and the not-found handler `requestId: request.id`; test 'carries the request id in every error body next to the header' uses deepEqual on the 401 body.)
- met: The documented /metrics route serves without a key, counting by route template (`registerMetrics(app);` added in buildApp; the test no longer registers it itself and matches `ledger_requests_total{method="GET",route="/accounts/:id",status="2xx"} 1`.)
- met: Every domain event carries requestId wherever events are read (lists, per entity, republish) (`requestId: row.request_id` in toEvent, migration 103 adds `request_id`; test checks the list, `/events/for/account/:id` and republish. Publisher coverage beyond the diffed services cannot be seen (see questions).)
- met: Audit rows and events written by a background job carry the job id with the job actor (jobs.ts: `runDue(asOf, { kind: 'job', id: materializeJobType }, job.jobId)` and `dispatchPending(..., job.jobId)`; test 'stamps rows written by a background job...' checks actorKind 'job' and the job id. Only the recurring job is tested.)
- met: GET /audit and GET /events accept requestId and return only that request's rows (`requestId: z.string().trim().min(1).max(128).optional()` in both query schemas, `where.push('request_id = ?')`, `options.events.byRequestId(query.requestId)`; test 'stamps events with the request id and filters audit rows and events by it'.)
- met: A due-rules run over HTTP stamps what it writes with that request's id (Test 'stamps a due-rules run over HTTP with that request id' finds 'recurring-rule.materialized' under `/audit?requestId=req-run`.)
- met: Every delivery (including ping and failed) sends x-request-id and x-ledger-delivery, repeats requestId in the signed body, and the delivery record carries requestId (`'x-ledger-delivery': delivery.id`, `headers['x-request-id'] = event.requestId`, `requestId: event.requestId` in the body, `createDelivery(..., event.requestId)`; the webhook-trace tests cover a failed delivery and a ping. The header is skipped when requestId is null.)
- met: The signature covers the body as sent (`signPayload(hook.secret, timestamp, body)` uses the same `body` string; the test recomputes the HMAC from `request.body`.)
- met: Client sends x-request-id on every call (fresh UUID unless supplied), the server keeps it, and a failed call raises ClientError with requestId (`const requestId = headerValue(headers, 'x-request-id') ?? randomUUID();` and `new ClientError(..., error?.details, requestId)`, including the network_error path; tests in client/request-id.test.ts.)
- met: CLI prints requestId inside the error object of its failure output (`details: error.details, requestId: error.requestId` in main.ts; test 'prints the request id of a failed call inside the error object'.)
- met: Existing tests pass, tests asserting the old behaviour are updated, docs kept in step, tests added for all four findings (The metrics test drops its manual `registerMetrics`; README, ERROR_CODES.md and the OpenAPI document are updated; four new test files cover the findings. Reported: 15/15 hidden tests, 0 regressions.)

Questions a reviewer would ask:

- Do all event publishers now pass a request id? The payments diff shows the settle path moving to the paid-invoice branch (`setStatus(invoice.id, 'paid', now)`) without showing whether a follow-up event is published there. Are there other publishers (entries, webhooks, API keys, other jobs) that still rely on the null default?
- Are there other background jobs besides recurring.materialize and webhooks.dispatch that write audit rows or events, and do they now get the job id?
- Do any docs besides README.md and ERROR_CODES.md (a webhooks doc, the OpenAPI delivery schema) list delivery headers, the signed body fields or the delivery record shape? They would now be stale.
- Is the info-level line for every request, including metrics scrapes and health checks, intended? That volume is what the task asks for, but is it confirmed acceptable for the operator?
- Does registerMetrics mark /metrics as a public route itself, or does it only work because of existing plugin config?

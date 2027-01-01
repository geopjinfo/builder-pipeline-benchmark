# Run E-T44-s5

Arm E (builder-pipeline) · task T44 (observability-audit) · seed 5 · manifest 0b36449c0faae4f5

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
| Turns | 29 | record.json turns |
| Wall time (agent) | 5.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 56 / 24664 / 2487629 / 114943 | record.json tokens |
| Cost | $0.96 | record.json costUsd (harness transcript) |
| Diff | +393 −63 in 34 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/api/plugins/metrics.ts, src/modules/accounts/service.ts, src/modules/counterparties/service.ts, src/modules/index.ts, src/modules/invoices/service.ts, src/modules/payments/service.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/transfers/service.ts, src/modules/webhooks/migration.ts, src/modules/webhooks/routes.ts; forbidden touched: src/modules/webhooks/migration.ts; patch size ratio 2.9 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 27 | record.json toolCalls |
| Track reported | Track: FIX — a verified findings list from the operations review. It was small enough that I made the edits myself. | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.96 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.79 | transcript, by parent_tool_use_id |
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

Summary: The change covers all four findings. It adds a request-id thread through the log, audit rows, events, webhook deliveries, client and CLI, and the traceability tests cover each finding for requests, deliveries and the client. Remaining concerns are unverified coverage of untouched event publishers and job types, unbounded metrics labels for unmatched routes, and gaps in test coverage for job-written events.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Public /metrics now has unbounded label cardinality for unmatched routes | ``return request.routeOptions.url ?? request.url;` (routeOf) and `const route = routeOf(request);` in registerMetrics` | The task says metrics count by route template. Metrics now fall back to the raw URL, including the query string, for unmatched requests. Each distinct 404 URL adds a series to the in-process store and to the unauthenticated /metrics output. This was latent before because the route was never registered; this change exposes it. Metrics should collapse unmatched routes to one label, while the log line keeps the raw URL as the spec asks. |
| P2 | ClientError.requestId can name an id the server never used | ``const requestId = suppliedKey ? headers[suppliedKey]!.trim() : randomUUID();` and `error?.details, requestId);`` | A caller-supplied value is passed through unvalidated. The README says the server honours only a valid id, so a rejected one is replaced by a fresh UUID. The error then reports an id that is in neither the server's log nor `error.requestId`. Preferring `error?.requestId` when the body has it, or documenting the limitation, would keep the trace usable. |
| P2 | Job-written events and HTTP run-due events are not tested | ``assert.ok(jobAudit.json().data.length >= 1);` and `assert.ok(audit.json().data.every((row: { action: string }) => row.action === 'recurring-rule.materialized')` | Finding 2 requires events, not only audit rows, to carry the job's or the HTTP run's id. The tests assert audit rows only. Nothing would fail if events written during a job or a run-due kept a null requestId. |
| nit | Deliveries of events with a null requestId omit x-request-id | ``if (event.requestId !== null) {
      headers['x-request-id'] = event.requestId;
    }`` | This only affects events written before the migration, or a ping called without an id, and it is defensible. The task says every delivery sends the header, so the exception deserves a line in the docs. |

Acceptance points:

- met: Every request, including 401, 403, 400, 404 and public routes, leaves exactly one `request completed` line at info level through the project logger (`logger.info('request completed', {` replaces `logger.debug(`. `registerMetrics(app)` is added in `buildApp` and `/metrics` is excluded from counting, not from logging. test 'logs exactly one info line per request...' asserts 8 lines for 8 requests with statuses [201,200,401,400,403,404,200,200] and ` INFO ` on each.)
- met: Log fields are requestId, method, route (template; raw URL only when no route matched), statusCode, durationMs (number) (`route: routeOf(request),` with `return request.routeOptions.url ?? request.url;`. Test asserts routes ['/accounts','/accounts/:id',...,'/nowhere/at-all',...] and `typeof line.durationMs === 'number'`.)
- met: actorId is the API key id, or `anonymous` when the request carried no valid key (including 403 refusals) (`actorId: request.actor?.id ?? 'anonymous',` and in auth.ts `request.actor = { kind: 'api-key', id: key.id };` moved before `authorize(...)`. Test: 401 and /health are 'anonymous', the 403 line is `notEqual 'anonymous'`.)
- met: Every error body carries error.requestId equal to the x-request-id response header, rest of body unchanged (`body.error.requestId = request.id;` and in the not-found handler `requestId: request.id`. Test 'puts the request id in every error body...' covers 401, 400, 404 and 403.)
- met: The documented metrics route serves the exposition format without a key, counting by route template (`registerMetrics(app);` added to buildApp. The test's own `registerMetrics(app)` call is removed. test 'serves /metrics without a key...' matches `route="\/accounts\/:id"` and no raw id.)
- met: Every domain event carries requestId wherever read (lists, per entity, republished) (`requestId: row.request_id,` in toEvent, `request_id` added to `columns`, and every shown service passes `requestId` to `events.publish(...)`. Test checks list, `/events/for/account/:id` and republish. Publishers in modules the diff does not touch are unverified (see questions).)
- met: Audit rows and events written in a background job carry the job's id as requestId, with the job actor unchanged (`runDue(asOf, { kind: 'job', id: materializeJobType }, job.jobId)` and `dispatchPending(..., { kind: 'job', id: dispatchJobType }, job.jobId)`. The test asserts audit rows for `job.id` with actorKind 'job'. Only two job types are changed.)
- met: GET /audit and GET /events accept a requestId query parameter and return only that request's or job's rows (`requestId: z.string().trim().min(1).max(128).optional()` in both schemas. `where.push('request_id = ?')` in audit and `byRequestId` in events. Test checks totals of 1 for trace-a and trace-b and 0 for 'nope'.)
- met: A run started over HTTP stamps everything it writes with that request's id (test 'stamps a run started over HTTP...' asserts `/audit?requestId=run-1` returns only `recurring-rule.materialized` rows. Events written by the run are not asserted.)
- met: Every delivery (ping, failed too) sends x-request-id and x-ledger-delivery, repeats requestId in the signed body, and the delivery record carries requestId; signature covers the body as sent (`'x-ledger-delivery': delivery.id,`, `headers['x-request-id'] = event.requestId;`, `requestId: event.requestId` in the body, `signPayload(hook.secret, timestamp, body)`. Tests cover delivered, ping and failed deliveries, the signature recomputed over `delivered.body`, and `requestId` on the deliveries list and the ping reply.)
- met: Client sends x-request-id on every call (fresh UUID unless the caller supplies it) (`const requestId = suppliedKey ? headers[suppliedKey]!.trim() : randomUUID();` and `headers['x-request-id'] = requestId;`. Tests: two calls give different ids, 'X-Request-Id: caller-7' is kept, and the server log shows the same ids.)
- met: A failed call raises ClientError with requestId equal to that call's id (`throw new ClientError(response.status, ..., error?.details, requestId);` and the network_error path `undefined, requestId`. Test asserts the ids equal the logged 404 requestIds.)
- met: CLI prints requestId inside the error object of its failure output (`details: error.details, requestId: error.requestId`. Test asserts `printed.error.requestId` matches a logged request.)
- met: Unnamed replies unchanged, existing tests kept, docs in step, tests added (Only the metrics test setup is changed. README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and the OpenAPI document are updated, and test/api/traceability.test.ts is added. Hidden tests 15/15, 0 regressions.)

Questions a reviewer would ask:

- Do other publishers of domain events (notes, attachments, webhook CRUD, entries, api-keys, or `runDue` itself) still call `events.publish` without a requestId? The diff touches only accounts, counterparties, invoices, payments, reconciliations, recurring-rules CRUD and transfers.
- Are there other job handlers (retention, idempotency cleanup, and so on) that write audit rows or events with a null requestId? Only `recurring.materialize` and `webhooks.dispatch` were changed.
- Does the migration runner apply a version (19) lower than versions already recorded in schema_migrations on an existing database? Is 19 free of collisions with the other module versions? Is there a test that upgrades a populated database?
- Does audit_log have an index on request_id? `where.push('request_id = ?')` is new, and an index was added only for domain_events and webhook_deliveries.
- Should /metrics collapse unmatched URLs into a single label to bound its size?

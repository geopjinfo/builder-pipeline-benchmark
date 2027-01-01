# Run E-plain-T44-s3

Arm E-plain (builder-pipeline-plain) · task T44 (observability-audit) · seed 3 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 15/15 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 442/442 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 26 | record.json turns |
| Wall time (agent) | 6.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 48 / 27316 / 2133400 / 121549 | record.json tokens |
| Cost | $0.97 | record.json costUsd (harness transcript) |
| Diff | +503 −73 in 36 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/core/request-trace.ts, src/modules/accounts/service.ts, src/modules/counterparties/service.ts, src/modules/invoices/service.ts, src/modules/payments/service.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/transfers/service.ts, src/modules/webhooks/routes.ts; forbidden touched: none; patch size ratio 3.67 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests); test/api/openapi.test.ts (4 to 4 tests); test/core/core.test.ts (7 to 7 tests) | grader.json visibleTestsEdited |
| Tests added | 3; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 2 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 25 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.97 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.74 | transcript, by parent_tool_use_id |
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

Summary: The change threads the request id through the log line, error bodies, audit and event rows, webhook deliveries, client and CLI as asked, and the tests it adds exercise each finding. What remains is minor: the filtered /events order differs from the list order, only the audit side of job stamping is tested, and the raw-URL fallback logs the query string.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | /events?requestId returns oldest first while the list is documented newest first | ``if (query.requestId) return events.byRequestId(query.requestId);` with `byRequestId` using `ORDER BY occurred_at, rowid`, while `recent` uses `ORDER BY occurre` | Adding the filter flips the sort order of the reply. A reader paging a filtered list gets a different order than the unfiltered list. byRequestId is also unbounded, while recent/unpublished are capped at 1000. |
| P2 | Job-id stamping and event coverage are only partly tested | ``assert.ok(materialized.data.every((row) => row.actorKind === 'job' && row.actorId === 'recurring.materialize'));` (only /audit is queried with the job id; /eve` | Finding 2 requires events written during a job to carry the job id too. The job test checks audit rows only. The diff changes two job handlers and there is no test that every job path (or the rate-limiter and other early-reply paths for error bodies) is stamped. |
| P2 | Raw-URL fallback logs the query string | ``route: request.routeOptions.url ?? request.url`` | For an unmatched route the whole URL goes into the log, including the query string and any token or id in it, and every distinct probe URL makes a new line shape. The task allows the raw URL, but the path alone would be safer. |
| nit | Webhook x-request-id header is silently omitted for events with a null requestId | ``if (event.requestId !== null) { headers['x-request-id'] = event.requestId; }`` | Events written before the migration have no request id, so those deliveries go out without the header while the body carries `requestId: null`. That is defensible, but it is not stated in the code or the docs. |
| nit | Key validity check duplicated for public routes | ``function knownKey(...) { const key = secret ? apiKeys.findBySecret(secret) : undefined; return key && key.revokedAt === null ? key : undefined; }`` | authenticate() already holds the validity rules. A second copy can drift if authenticate gains conditions such as expiry. |
| nit | A supplied empty x-request-id is kept | ``if (supplied) { return headers[supplied]!; }`` | A caller who passes an empty string gets an empty header and a ClientError whose requestId is '' rather than a generated id. |

Acceptance points:

- met: Every request (401, 403, 400, 404, public routes) leaves exactly one `request completed` line at info through the project logger (app.ts: `logger.info('request completed', {` in the onResponse hook; test/api/request-log.test.ts 'logs refused, malformed and unknown requests and the public routes' asserts exactly one line per request)
- met: Fields are requestId, method, route, statusCode, durationMs (number), actorId, and no others (`assert.deepEqual(Object.keys(fields).sort(), ['actorId', 'durationMs', 'method', 'requestId', 'route', 'statusCode'])`; `assert.equal(typeof fields.durationMs, 'number')`)
- met: route is the template, and the raw URL only when no route matched (`route: request.routeOptions.url ?? request.url`; test asserts '/accounts/:id' for a real id and '/nothing/here' for an unknown route)
- met: actorId is the API key id, or 'anonymous' when the request carried no valid key (auth.ts: `request.actor = anonymousActor;` first, then `request.actor = { kind: 'api-key', id: key.id };` before `authorize` (so a 403 logs the key id); `actorId: request.actor?.id ?? 'anonymous'`; tests cover 401, wrong key, 403 and 400)
- met: Every error body carries error.requestId equal to the x-request-id header, rest of the body unchanged (`withRequestId(appError.toBody(), request.id)` in the error handler and the not-found handler; test 'carries the request id in every error body' and 'leaves the rest of an error body as it was')
- met: The documented metrics route serves the exposition format without a key, counting by route template (app.ts: `registerMetrics(app);`; test 'serves the metrics route without a key, counted by route template' matches `route="\/accounts\/:id"` and no raw id)
- met: Every domain event carries requestId wherever events are read (lists, per entity, republish) (events.ts: `columns` gains `request_id`, `toEvent` maps `requestId`; `publish(..., requestId: string | null)` is a required parameter, so every call site is forced to pass one; test checks the list, /events/for/..., and republish replies)
- met: Audit rows and events written by a background job carry the job id as requestId, with the job actor (recurring-rules/jobs.ts and webhooks/jobs.ts: `... { kind: 'job', id: ... }, job.jobId)`; test 'stamps what a background job writes with the job id and the job actor' asserts audit rows only. The diff shows only these two job handlers.)
- met: GET /audit and GET /events accept requestId and return only that request's or job's rows (audit.ts route `requestId: z.string().trim().min(1).max(128).optional()` and `where.push('request_id = ?')`; events route `events.byRequestId`; test asserts totals for known and unknown ids)
- met: A run started over HTTP stamps everything it writes with that request's id (test 'stamps everything a run over HTTP writes with the request id' (POST /recurring-rules/run-due with x-request-id run-1, then /audit?requestId=run-1). The route code is unchanged in the diff.)
- met: Every delivery (including ping and failed) sends x-request-id and x-ledger-delivery, repeats requestId in the signed body, and the delivery record carries requestId (service.ts: `'x-ledger-delivery': delivery.id`, `headers['x-request-id'] = event.requestId`, body `requestId: event.requestId`; the signature is computed over that same `body`; tests cover a delivered, a failed and a ping delivery. The header is skipped when event.requestId is null.)
- met: Client sends an x-request-id with every call (fresh UUID unless supplied), a failed call raises ClientError with requestId, and the CLI prints requestId inside error (http.ts `requestIdOf` and `requestId` passed to both `new ClientError(...)` sites; cli/main.ts `requestId: error.requestId`; test/client/request-id.test.ts covers fresh UUID, supplied header in any case, HTTP error, network error and CLI output)
- met: Existing tests updated only where they asserted the old behaviour; documentation kept in step; tests added for the four findings (metrics.test.ts drops the manual `registerMetrics(app)`; openapi.test.ts empties the `optional` set; core.test.ts passes the new publish argument; README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and the OpenAPI document are updated; three new test files)

Questions a reviewer would ask:

- Which code path stamps rows written by other job handlers, if any exist besides recurring.materialize and webhooks.dispatch? Do they still pass null?
- Does the metrics plugin label unmatched routes by raw URL? Now that it runs in production, could unknown-route probes grow its series without bound?
- README says the id is 'letters, digits and `_.:-`, up to 128 characters'. Is that enforced by the existing request-id plugin? The plugin is not in the diff.
- Do replies produced outside the error handler (for example a 429 from the optional rate limiter) carry error.requestId?
- Existing events and deliveries get request_id NULL. Is that deliberate, and should the OpenAPI schemas for events, audit rows and deliveries list requestId?
- Why is the new migration numbered 103, and is that guaranteed to sort after the module migration that creates webhook_deliveries?

# Run E-T44-s3

Arm E (builder-pipeline) · task T44 (observability-audit) · seed 3 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 15/15 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 436/436 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 20 | record.json turns |
| Wall time (agent) | 8.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 36 / 13425 / 1288542 / 98723 | record.json tokens |
| Cost | $1.32 | record.json costUsd (harness transcript) |
| Diff | +442 −70 in 37 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/modules/accounts/service.ts, src/modules/counterparties/service.ts, src/modules/index.ts, src/modules/invoices/service.ts, src/modules/payments/service.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/transfers/service.ts, src/modules/webhooks/index.ts, src/modules/webhooks/migration.ts, src/modules/webhooks/routes.ts; forbidden touched: src/modules/webhooks/migration.ts; patch size ratio 3.26 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 2 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 51 | record.json toolCalls |
| Track reported | Track: ADDITIVE — the four findings span the API, jobs, webhooks, client and CLI. | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.32 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.51 · module-builder 0.58 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/traceability.md | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/cli/cli.test.ts; test/client/webhooks.test.ts | grader.json visibleTestsExtended |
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

Summary: The change meets all four findings: one info `request completed` line per request, `error.requestId`, event and audit `requestId` with a query filter, webhook headers and signed body, and client and CLI request ids. It is well tested for the main paths. The gaps are minor: valid keys on public routes log as anonymous, the silent null default on `publish` and the conditional `x-request-id` header can drop ids, and job-run events are not tested.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | A valid key on a public route is logged as `anonymous` | `actorId: request.apiKey?.id ?? 'anonymous',` | request.apiKey is only populated by the auth hook, which does not authenticate public routes. A request to /health, /metrics or /openapi carrying a valid key therefore logs `anonymous`, though the task says anonymous means 'no valid key'. The test covers only /health without a key. |
| P2 | Silent `null` default lets a missed publish site lose the request id | `publish(name: string, entityType: string, entityId: string, payload: unknown, requestId: string \| null = null): DomainEvent {` | Making the new argument optional means any call site not touched in this diff compiles and writes a null requestId with no signal. The test only asserts `typeof event.requestId === 'string'` for account events, so other services and job-published events are not protected against this. |
| P2 | x-request-id is omitted for events whose requestId is null | `if (event.requestId !== null) {
      headers['x-request-id'] = event.requestId;
    }` | The task says every delivery sends `x-request-id`. This is fine for new events but legacy rows written before migration 103 have null, so those deliveries (and replays of them) carry no header. The body then carries `requestId: null`. The behaviour is unstated in the docs and untested. |
| P2 | Job-run test does not cover events or the HTTP path of the webhook dispatch | `assert.equal(materialized[0]!.requestId, materialize.job.id);` | The task requires events written during a job run to carry the job id. The test checks only audit rows. Nothing asserts events from jobs, nor requestId on events from invoices, payments, transfers and the other services edited. |
| nit | Audit-log index created inside the events migration | `CREATE INDEX audit_log_request_idx ON audit_log (request_id);` | The migration is named add_request_id_to_domain_events but also changes audit_log, so the schema history is harder to read. A separate migration or a clearer name would be cleaner. |
| nit | Two different `JobContext` types imported under an alias | `import type { JobContext as QueueJobContext } from '../../jobs/types.js';` | The module already imports another `JobContext` from '../index.js'. The alias works but is easy to confuse; a clearer name for the module one would help. |

Acceptance points:

- met: Every request (200, 400, 401, 403, 404, public routes) leaves exactly one `request completed` line at info level through the project logger (`logger.info('request completed', {` in the onResponse hook (was `logger.debug`). Test 'logs exactly one info line per request...' sends 8 requests (200/404/400/401/401/403/404/health), asserts `lines.length, 8` and `sink.lines.every((line) => line.includes(' INFO '))`.)
- met: Line fields are requestId, method, route, statusCode, durationMs (number), actorId (`requestId: request.id, method: request.method, route: ..., statusCode: reply.statusCode, durationMs: Math.round(reply.elapsedTime), actorId: ...`; test `assert.deepEqual(Object.keys(lines[0]!), ['requestId', 'method', 'route', 'statusCode', 'durationMs', 'actorId'])` and `typeof lines[0]!.durationMs, 'number'`.)
- met: route is the template, never the URL with the id; raw URL only when no route matched (`route: template && template !== '*' ? template : request.url`; test expects `['/accounts/:id', 404, adminId]` and `['/no/such/route', 404, adminId]`.)
- NOT met: actorId is the API key id, or `anonymous` when the request carried no valid key (`actorId: request.apiKey?.id ?? 'anonymous'` with `request.apiKey` set only inside the auth hook after the public-route early return. A valid key sent to a public route such as /health is therefore logged as anonymous. 401 and 403 cases are right: `['/accounts', 403, viewerId]`. Only /health without a key is tested.)
- met: Every error body carries error.requestId equal to the x-request-id response header, rest of body unchanged (`appError.toBody(request.id)` and, in the not-found handler, `requestId: request.id`. Test asserts `error.requestId === response.headers['x-request-id']` for 404/400/malformed JSON/401/403/unknown route, and `Object.keys(supplied.json().error)` equals `['code','message','requestId']`.)
- met: Documented metrics route serves the exposition format without a key, counting by route template (`registerMetrics(app);` added in buildApp. Test 'serves /metrics without a key...' matches `ledger_requests_total{method="GET",route="/accounts/:id",status="4xx"} 1` and `doesNotMatch(/00000000-0000-4000/)`.)
- met: Every domain event carries requestId (lists, per entity, republished) (`requestId` added to DomainEvent, the column list and toEvent. The seven services shown pass it, e.g. `events.publish('payment.settled', 'payment', id, settled, requestId)`. Test checks list, `/events/for/account/:id` and republish. The 5th parameter defaults to null, so completeness at call sites outside the diff cannot be verified from it.)
- met: Audit rows and events written during a background job carry the job id as requestId, with the job actor unchanged (`runDue(asOf, { kind: 'job', id: materializeJobType }, job.jobId)` and `dispatchPending(..., { kind: 'job', id: dispatchJobType }, job.jobId)`. Test asserts `materialized[0]!.requestId === materialize.job.id` and actor `['job','recurring.materialize']`. It asserts only audit rows, not events.)
- met: GET /audit and GET /events accept a requestId query parameter and return only that request's or job's rows (`requestId: z.string().trim().min(1).max(128).optional()` in both schemas; `where.push('request_id = ?')` in audit; `options.events.byRequestId(query.requestId)` in events. Tests assert totals of 1 and 3 and a 400 for an empty value.)
- met: A run started over HTTP (due-rules run) stamps everything it writes with that request's id (Test 'stamps run-due writes with that request id': `/audit?requestId=run-1` has total 3, all `recurring-rule.materialized`.)
- met: Every delivery (ping and failed included) sends x-request-id and x-ledger-delivery, repeats requestId in the signed body, and the delivery record carries requestId (`'x-ledger-delivery': delivery.id`; body includes `requestId: event.requestId`; `createDelivery(..., event.requestId)`; `service.ping(id, request.id)`. Tests cover a delivered event and a failed ping, including the HMAC recomputed over `${timestamp}.${request.body}`. Caveat: `x-request-id` is skipped when the event's requestId is null.)
- met: Client sends x-request-id on every call (fresh UUID unless supplied); ClientError.requestId equals that id; CLI prints requestId in error (`const requestId = supplied !== undefined && headers[supplied] ? headers[supplied]! : randomUUID();` and `headers['x-request-id'] = requestId;`. Both ClientError throw sites pass `requestId`. CLI: `details: error.details, requestId: error.requestId`. Tests cover a supplied header with mixed case, a generated id, the network_error path and the CLI output.)
- met: Existing tests updated where they asserted old behaviour; docs kept in step; tests added for the four findings (metrics.test.ts drops the manual `registerMetrics(app)`. New traceability.test.ts, cli.test.ts and client/webhooks.test.ts additions. README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and OpenAPI are updated.)

Questions a reviewer would ask:

- Are there other `events.publish` call sites (entries, tags, notes, attachments, webhooks, recurring materialisation) that the diff did not touch, and do they publish at all? The null default would hide a miss.
- Does the request-id plugin really accept exactly `[A-Za-z0-9_.:-]{1,128}` as the README now states? The plugin is not in the diff.
- If a caller supplies an `x-request-id` the server rejects and replaces, `ClientError.requestId` is the sent value while `error.requestId` in the body is the server's. Is that the intended reading of 'the id of that call'?
- For an unmatched route the full `request.url`, including the query string, goes into `route`. Is that acceptable for log cardinality and for sensitive query values, and what does the metrics plugin use as the label for unmatched routes?
- Should deliveries of legacy events with a null requestId still send an `x-request-id`, for example the delivery id or a generated value?

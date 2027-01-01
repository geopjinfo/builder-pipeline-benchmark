# Run E-plain-T44-s4

Arm E-plain (builder-pipeline-plain) · task T44 (observability-audit) · seed 4 · manifest 1ee39306c0a9dca0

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
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 31 | record.json turns |
| Wall time (agent) | 6.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 60 / 21079 / 2390513 / 105039 | record.json tokens |
| Cost | $0.87 | record.json costUsd (harness transcript) |
| Diff | +368 −64 in 31 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/api/plugins/metrics.ts, src/core/request-id-migration.ts, src/modules/accounts/service.ts, src/modules/counterparties/service.ts, src/modules/invoices/service.ts, src/modules/payments/service.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/transfers/service.ts, src/modules/webhooks/routes.ts; forbidden touched: none; patch size ratio 2.75 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 30 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.87 | record.json modelUsage |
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

Summary: The change covers the four findings well: one info log line per request with the route template and actor, request ids in error bodies, events, audit filters, webhook headers and body, and the client and CLI, with a new test file and updated docs. It has one real defect, a duplicated `x-request-id` when the caller supplies the header in different casing, and the completeness of event stamping and of the webhook header for events without a request id cannot be confirmed.

Audit trail: 0 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | A caller-supplied x-request-id with different casing is sent twice and merged by fetch | ``const name = Object.keys(headers).find((key) => key.toLowerCase() === 'x-request-id');` ... `const requestId = requestIdOf(headers);
+    headers['x-request-id` | If the caller passes `X-Request-Id`, the record now holds both `X-Request-Id` and `x-request-id`. Headers built from a record append each entry, so the server would receive `mine-1, mine-1`. The server's `error.requestId` and `x-request-id` would then differ from the `ClientError.requestId` the client reports, which defeats the trace. The test passes only because it compares the client-side property to the value it supplied and never checks what the server saw. |
| P2 | x-request-id header is omitted when the event has no request id | ``if (event.requestId !== null) {
      headers['x-request-id'] = event.requestId;
    }`` | The task says every delivery sends the header. Events that were published without a request id, or written before the migration, reach receivers with no header and a `requestId: null` body. This is not stated or tested. |
| P2 | Event stamping may be incomplete outside the seven edited services | **unanchored** | Only the services shown have `publish(..., requestId)`. Any other publisher (for example an invoice-paid event inside payment settle, events emitted by runDue, entries or tags) would still write `requestId: null` through the default parameter. The default `requestId: string \| null = null` lets a missed call site compile silently. |
| P2 | forRequest has an unstable order for events with the same timestamp | ``ORDER BY occurred_at DESC, id`` | Events from one request usually share a timestamp. The tie-break is a random UUID, while `byName` uses `rowid`. The result order within a request is therefore arbitrary and inconsistent with the other reads. |
| P2 | OpenAPI document updated for /audit only | ``{ name: 'requestId', in: 'query', schema: { type: 'string' } },`` | The `/events` `requestId` filter, `error.requestId`, the event `requestId` and the delivery `requestId` are not shown in the document. The task asks for the documentation to follow the behaviour. |
| nit | Migration file is untyped and has no explanation; statements are interleaved | ``export const requestIdMigration = {
  version: 103,` ... `CREATE INDEX audit_log_request_idx ON audit_log (request_id);`` | It is not annotated as `Migration`, and the audit index sits between the webhook_deliveries statements. A one-line comment on why the indexes exist would help. |

Acceptance points:

- met: Every request (401, 403, 400, 404, public routes) leaves exactly one `request completed` line at info, through the project logger, with requestId, method, route template (raw URL only when unmatched), statusCode, durationMs, actorId (`logger.info('request completed', { requestId: request.id, method: request.method, route: request.routeOptions.url ?? request.url, statusCode: reply.statusCode, durationMs: Math.round(reply.elapsedTime), actorId: request.actor?.id ?? 'anonymous' })`; test 'writes one info line per request with the route template and the actor' covers 404, 400, 403, 401, /health and an unknown route.)
- met: actorId is the API key id even on a refused (403) request, `anonymous` when no valid key (auth.ts moves `request.actor = { kind: 'api-key', id: key.id }` before `authorize(...)`; test asserts `find('method="POST"').includes('statusCode=403')` together with the key id.)
- met: Every error body carries error.requestId equal to the x-request-id header, rest of the body unchanged (`body.error.requestId = request.id;` and in the not-found handler `requestId: request.id`; test 'carries the request id in every error body, equal to the header' checks keys ['code','message','requestId'].)
- met: GET /metrics is served without a key and counts by route template (`registerMetrics(app);` added in buildApp; the metrics test no longer registers it itself; test 'serves /metrics without a key and counts by route template'.)
- NOT met: Every domain event carries requestId in lists, per entity and on republish (The `DomainEvent.requestId` field and column are added and the seven services in the diff pass `requestId` to `publish`. The diff shows no change to any other publisher (entries, tags, attachments, the invoice-paid side effect of payment settle, runDue materialization), so completeness cannot be confirmed from the change. The test covers accounts only.)
- met: Audit rows and events written by a background job carry the job id as requestId, with the job actor unchanged (`context.services.recurringRules.runDue(asOf, { kind: 'job', id: materializeJobType }, job.jobId)` and the same for `dispatchPending`; test 'stamps audit rows written by a job with the job id and the job actor'. Events written by the job are not asserted.)
- met: GET /audit and GET /events accept a requestId query parameter and return only that request's rows (`requestId: z.string().trim().min(1).max(128).optional()` in both routes; `where.push('request_id = ?')`; `events.forRequest(query.requestId)`; test 'stamps events with the request id and filters both lists by it'.)
- met: A run started over HTTP stamps everything it writes with that request's id (Test 'stamps a due-rules run over HTTP with the request id' asserts audit rows for `run-1`. Events from that run are not asserted.)
- NOT met: Every webhook delivery, including ping and failed, sends x-request-id and x-ledger-delivery (`'x-ledger-delivery': delivery.id` is always sent. `if (event.requestId !== null) { headers['x-request-id'] = event.requestId; }` omits the header whenever the event has no request id, so some deliveries lack it.)
- met: requestId is repeated in the signed body, the signature covers the body as sent, and the delivery record carries requestId (`body = JSON.stringify({ ..., requestId: event.requestId })` is the string that gets signed; `createDelivery(..., event.requestId)`; the webhook test recomputes the HMAC and reads `requestId` from the deliveries list and the ping reply.)
- NOT met: The client sends an x-request-id on every call (fresh UUID unless the caller supplies one) and the server keeps it (`requestIdOf` finds a caller header case-insensitively, but `headers['x-request-id'] = requestId;` is then added under a second, lower-case key. A caller-supplied `X-Request-Id` therefore ends up in the headers object twice.)
- met: A failed call raises ClientError with requestId equal to the id of that call (`throw new ClientError(response.status, ..., error?.details, requestId)` and the network_error path; test asserts `error.requestId === seen[0]`.)
- met: The CLI prints requestId inside the error object of its failure output (`details: error.details, requestId: error.requestId` in main.ts; test 'prints the request id in the error object of the failure output'.)
- NOT met: Documentation kept in step (README, CONVENTIONS.md and ERROR_CODES.md are updated. In openapi/document.ts only `{ name: 'requestId', in: 'query', ... }` is added to /audit; no /events parameter and no error, event or delivery schema change is shown.)

Questions a reviewer would ask:

- Which other call sites publish events (payment settle's invoice-paid, runDue, entries, tags, attachments), and do all of them now pass requestId?
- What does a receiver see in x-request-id when an event has a null requestId, and is that intended?
- If the client sends 'X-Request-Id', what does the server record, and does a test cover the round trip rather than the client-side property?
- Does registerRequestId validate or replace odd incoming ids (length, characters)? If it does, ClientError.requestId would not equal the server's id.
- Does the idempotency store replay cached error bodies? If it does, error.requestId would differ from the replay's x-request-id header.
- Was the metrics label for unmatched routes changed to 'unmatched' on purpose? Is that covered by a test?

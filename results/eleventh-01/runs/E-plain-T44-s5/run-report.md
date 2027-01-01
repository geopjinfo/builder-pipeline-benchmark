# Run E-plain-T44-s5

Arm E-plain (builder-pipeline-plain) · task T44 (observability-audit) · seed 5 · manifest 1ee39306c0a9dca0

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
| Turns | 24 | record.json turns |
| Wall time (agent) | 4.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 48 / 23750 / 1805669 / 106175 | record.json tokens |
| Cost | $0.84 | record.json costUsd (harness transcript) |
| Diff | +448 −81 in 36 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/api/plugins/request-log.ts, src/modules/accounts/service.ts, src/modules/counterparties/service.ts, src/modules/index.ts, src/modules/invoices/service.ts, src/modules/payments/service.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/transfers/service.ts, src/modules/webhooks/index.ts, src/modules/webhooks/migration.ts, src/modules/webhooks/routes.ts; forbidden touched: src/modules/webhooks/migration.ts; patch size ratio 3.37 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests); test/core/core.test.ts (7 to 7 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 23 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.84 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.64 | transcript, by parent_tool_use_id |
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

Summary: The change meets all four findings: one info line per request with the route template and actor, `error.requestId` in every error body, request-id stamping and filtering on audit and events, webhook headers and body, and the client and CLI trace. It does so with real tests and updated docs, and I found no P0 or P1 defect. The remaining issues are minor: `x-request-id` is omitted for events with no request id, `byRequestId` is unbounded, and there is no test for events written inside a job or for the new migration on a populated database.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Webhook delivery omits x-request-id when the event has no request id | `if (event.requestId !== null) {
      headers['x-request-id'] = event.requestId;
    }` | The task says every delivery sends the header. Events stored before the migration have a null `request_id`, so their deliveries (including a dispatch retry) carry no header and a `requestId: null` body. The gap is legitimate, since those events have no id, but it is not stated anywhere and no test covers it. |
| P2 | Request-id event lookup is unbounded and orders differently from the other event lists | `options.events.byRequestId(query.requestId) ... ORDER BY occurred_at DESC, rowid DESC` | `recent` and `unpublished` are capped at 1000 rows and tie-break on `id`. `byRequestId` has no cap and tie-breaks on `rowid`. A large job id (a dispatch that writes many events) loads every row before paging in memory. Paging order within the same timestamp also differs between the filtered and unfiltered views. |
| P2 | No test that events written inside a background job carry the job id | `const materialized = ctx.app.audit.list({ requestId: materialize.job.id, limit: 10, offset: 0 });` | The job test checks audit rows only. The requirement that events written while a job runs carry the job id is not asserted, so a service that publishes with `null` inside `runDue` would still pass. |
| P2 | New migration is numbered inside the module range and is not tested against a populated database | `export const requestIdMigration: Migration = {
  version: 19,` | Existing databases may already have applied versions above 19. Whether the runner applies by set membership or by max version is not visible in the diff, and no test upgrades a database that already holds events, deliveries and audit rows. |
| nit | Client requestId can differ from the server's id for an unusable supplied id | `const requestId = supplied === undefined ? randomUUID() : headers[supplied]!;` | A caller-supplied empty or invalid id is sent as is. The server then generates its own id (README: 'when it sends a valid one'), so `error.requestId` and `ClientError.requestId` can disagree. An empty string is accepted by the client. |
| nit | Error type and schema disagree on whether requestId is required | `requestId?: string;  /  required: ['code', 'message', 'requestId'],` | `ErrorBody.requestId` is optional while the OpenAPI schema requires it. |
| nit | Unmatched-route log line includes the query string | `route: request.routeOptions.url ?? request.url,` | This follows the task, but `request.url` includes the query string, so query values are written to the log and the line shape still varies per URL for unknown routes. |

Acceptance points:

- met: Every request (401, 403, 400, 404, public routes) leaves exactly one `request completed` line at info through the project logger (`logger.info('request completed', {...})` in an `onResponse` hook in src/api/plugins/request-log.ts. Test 'logs refused, malformed, unknown and public requests too' checks `/accounts 401`, `/accounts 403`, `/accounts 400`, `/nowhere/at/all 404`, `/health 200`, `/metrics 200`. The old `logger.debug` hook is removed from app.ts.)
- met: Log fields are requestId, method, route (template; raw URL only when no route matched), statusCode, durationMs (number), actorId (key id or `anonymous`) (`route: request.routeOptions.url ?? request.url`, `durationMs: Math.round(reply.elapsedTime)`, `actorId: request.actor?.id ?? anonymousActor`. auth.ts now sets `request.actor` before `authorize(...)`, so a 403 shows the key id. Test regex: `route="\/accounts\/:id" statusCode=404 durationMs=\d+ actorId="[0-9a-f-]{36}"`, and the missing id is asserted absent from the line.)
- met: Every error body carries `error.requestId` equal to the `x-request-id` header, rest of body unchanged (`withRequestId(appError.toBody(), request.id)` in the error handler and in the not-found handler. Test 'puts the request id in every error body' covers 401, 400, unknown route and 404, and a caller-supplied id. The rate limiter's reply is not visible in this change.)
- met: The documented metrics route serves the exposition format without a key, counted by route template (`registerMetrics(app)` is now called in `buildApp` (the test no longer registers it). Test 'serves the metrics without a key' matches `ledger_requests_total{method="GET",route="/accounts/:id",status="4xx"} 1` and checks the id is absent.)
- met: Every domain event carries `requestId` in lists, per entity and republished (`DomainEvent.requestId`, `publish(..., requestId)`, and the migration `ALTER TABLE domain_events ADD COLUMN request_id TEXT`. All services now pass `requestId`. Test asserts `/events/for/account/:id` and the republish reply carry 'req-a'.)
- met: Audit rows and events written in a background job carry the job id as `requestId`, with the job actor unchanged (jobs.ts: `runDue(asOf, {kind:'job',...}, job.jobId)` and `dispatchPending(..., job.jobId)`. The test checks audit rows by job id, `actorKind` 'job', and action `['webhook.dispatched']`. It does not check events written during a job.)
- met: `GET /audit` and `GET /events` accept a `requestId` query parameter and return only that request's rows (`requestId: z.string().trim().min(1).max(128).optional()` on both routes. `where.push('request_id = ?')` in audit; `byRequestId` in events. Test checks `/audit?requestId=req-a`, `/events?requestId=req-a` and combining it with `&name=`.)
- met: A run started over HTTP stamps everything it writes with that request's id (Test 'stamps a due-rules run started over HTTP' posts `/recurring-rules/run-due` with id 'run-1' and asserts all `/audit?requestId=run-1` rows are `recurring-rule.materialized`. The route code that passes `request.id` is not in the diff, so I take it from the test.)
- NOT met: Every delivery (ping and failed too) sends `x-request-id` and `x-ledger-delivery` (`x-ledger-delivery` is always sent. `if (event.requestId !== null) { headers['x-request-id'] = event.requestId; }` omits `x-request-id` for events with a null request id (rows stored before the migration).)
- met: Signed body repeats `requestId`; delivery record carries `requestId`; signature covers the body as sent (The body JSON includes `requestId: event.requestId` and `signPayload(hook.secret, timestamp, body)` signs the same string. `WebhookDelivery.requestId` is stored by `createDelivery`. The test recomputes the signature from `request.body` and checks the ping reply `requestId` 'ping-1'.)
- met: Client sends `x-request-id` on every call (fresh UUID unless supplied); failure raises ClientError with `requestId` equal to that call's id; CLI prints it in the `error` object (`withRequestId` uses `randomUUID()` or the case-insensitive supplied header. `new ClientError(..., error?.details, requestId)` on HTTP failure and on `network_error`. cli/main.ts adds `requestId: error.requestId`. Tests cover a fresh id per call, a supplied 'X-Request-Id', a network failure, and the CLI output.)
- met: Existing replies not named by the findings stay as they are; docs and tests are updated (Only the named bodies change (error, event, delivery, webhook body). README, ARCHITECTURE, CONVENTIONS and ERROR_CODES are updated. The existing tests are adjusted only for the new `publish` signature and the metrics registration.)

Questions a reviewer would ask:

- Does the rate limiter (and any other plugin that replies without the error handler) also put `error.requestId` in its body?
- Does the migration runner apply by set of applied versions? Version 19 sits below versions that existing databases may already have applied.
- Should a delivery of a legacy event with no request id still send an `x-request-id`, or is omitting it intended?
- Are events published from inside the recurring job given the job id? The test only proves it for audit rows.
- Do the OpenAPI response schemas for events and deliveries list `requestId`? Only the query parameters and the error schema were changed.

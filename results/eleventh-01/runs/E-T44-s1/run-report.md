# Run E-T44-s1

Arm E (builder-pipeline) · task T44 (observability-audit) · seed 1 · manifest 0b36449c0faae4f5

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
| Turns | 34 | record.json turns |
| Wall time (agent) | 5.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 66 / 23343 / 2733145 / 103896 | record.json tokens |
| Cost | $0.92 | record.json costUsd (harness transcript) |
| Diff | +427 −70 in 33 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/plugins/auth.ts, src/api/plugins/metrics.ts, src/modules/accounts/service.ts, src/modules/counterparties/service.ts, src/modules/invoices/service.ts, src/modules/payments/service.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/transfers/service.ts, src/modules/webhooks/migration.ts, src/modules/webhooks/routes.ts; forbidden touched: src/modules/webhooks/migration.ts; patch size ratio 3.17 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests); test/core/core.test.ts (7 to 7 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 32 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.92 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.82 | transcript, by parent_tool_use_id |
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

Summary: The change implements most of the four findings well, with a single logging path, header and body propagation, the job id as requestId, and thorough new tests. However, the counterparties service references a `requestId` that the diff does not declare, typecheck fails, and one existing test regresses, so it cannot be approved as is.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P0 | Counterparty service uses a `requestId` that the diff never declares; typecheck fails | ``this.deps.events.publish('counterparty.created', 'counterparty', created.id, created, requestId);` (also `.updated` and `.deleted`)` | The counterparties hunks add `requestId` to publish calls, but the diff shows no audit.record with requestId and no signature change in that service, unlike the other services. If the identifier is not in scope, this is a compile error. Under a transpile-only runner it is a ReferenceError on every counterparty write. This matches 'Typecheck: false' and the one regression. Callers and routes would also need to pass an id. |
| P1 | `publish` now has a required fourth parameter, and the diff does not show all callers updated | ``publish(name: string, entityType: string, entityId: string, payload: unknown, requestId: string \| null): DomainEvent {`` | Any publisher the diff does not touch (other modules, job code) now fails typecheck. Making the id required is right for guaranteeing stamping, but only if every caller is converted. The failing typecheck suggests at least one is not. |
| P2 | x-request-id header omitted for deliveries whose event has no request id | ``if (requestId !== null) {
      headers['x-request-id'] = requestId;
    }`` | The task says every delivery sends the header. Legacy events with `request_id` NULL, for example from an old outbox, get no header and a null `requestId` in the signed body. That is defensible, but it is undocumented and untested. |
| P2 | Raw URL, including the query string, is logged and used as a metrics label for unmatched routes | ``return request.routeOptions.url ?? request.url;`` | The task allows the raw URL when no route matched. Here it includes the query string, which can carry secrets or unbounded values, and it is also the metrics label. Stripping the query part would be safer. |
| nit | Core migrations import a module migration directly | ``import { deliveryRequestIdMigration } from '../modules/webhooks/migration.js';`` | A module-owned table is altered by a version-105 migration wired in core, outside `moduleMigrations`. It works because versions sort, but it breaks the ownership split in the comment above `migrations`. |

Acceptance points:

- met: F1: every request (401, 403, 400, 404, public routes) leaves exactly one `request completed` line at info through the logger, with requestId, method, route (template, raw URL only when unmatched), statusCode, durationMs (number), actorId (key id or anonymous) (`logger.info('request completed', { requestId: request.id, method: request.method, route: routeLabel(request), statusCode: reply.statusCode, durationMs: Math.round(reply.elapsedTime), actorId: request.apiKey?.id ?? 'anonymous' })`; auth.ts now sets `request.apiKey = key;` before `authorize(...)` so a 403 is attributed. Test 'logs exactly one line per request with route template, status and actor' and 'attributes a refused (403) request to its key'.)
- met: F1: every error body carries error.requestId equal to the x-request-id header, rest of body unchanged (`body.error.requestId = request.id;` and `error: { code: 'not_found', message: ..., requestId: request.id }` in the not-found handler. Test 'puts the request id in every error body, equal to the response header'. The diff does not show the unexpected-error (5xx) branch above the context, so I cannot confirm it is covered.)
- met: F1: documented /metrics route serves exposition format without a key, counted by route template (`registerMetrics(app);` added to buildApp; `routeLabel(request)` is shared. Test 'serves /metrics without a key, counted by route template'. The auth skip for /metrics is not in the diff, so it must already exist.)
- NOT met: F2: every domain event carries requestId in lists, per-entity reads and republish (events.ts adds `request_id` to `columns` and `toEvent`, and the services pass `requestId`. But counterparties/service.ts passes a `requestId` that the diff never shows being declared or threaded in (see finding 1), and typecheck fails.)
- met: F2: job-written audit rows and events carry the job id; GET /audit and GET /events accept requestId; HTTP-started runs use the request id (`context.services.recurringRules.runDue(asOf, {...}, job.jobId)`, `dispatchPending(..., job.jobId)`, `where.push('request_id = ?')`, `options.events.forRequest(query.requestId)`. Tests 'stamps events with the request id and filters...', 'stamps a due-rules run over HTTP...', 'stamps rows written by background jobs with the job id and the job actor'.)
- NOT met: F3: every delivery (ping, failed included) sends x-request-id and x-ledger-delivery, repeats requestId in the signed body, and the delivery record carries requestId (`'x-ledger-delivery': delivery.id` is always sent, and the body includes `requestId`, which the signature covers. But `if (requestId !== null) { headers['x-request-id'] = requestId; }` omits the header when the event has a null requestId (events written before the migration). Test 'carries the request id and delivery id in headers, signed body and record' covers non-null cases only.)
- met: F4: client sends x-request-id on every call (fresh UUID unless supplied), ClientError.requestId equals it, CLI prints requestId inside the error object (`headers['x-request-id'] = requestId;`, `new ClientError(response.status, ..., error?.details, requestId)`, and the CLI `details: error.details, requestId: error.requestId`. Tests 'sends a fresh x-request-id per call...' and 'prints requestId inside the error object of a failed CLI call'.)
- NOT met: Replies not named by the findings stay exactly as they are; existing tests pass except those asserting old behaviour; docs kept in step; tests added (Regressions: 1 and Typecheck: false. README, CONVENTIONS, ERROR_CODES and openapi are updated and test/api/traceability.test.ts is added, but the change does not compile.)

Questions a reviewer would ask:

- Where does `requestId` come from in the counterparties service create/update/delete? Does the service signature and its routes pass it, and why does the diff show no change there?
- Does every other caller of `events.publish` (other modules, jobs, scripts) pass the new argument? What does `tsc --noEmit` report?
- Which existing test regressed, and is it an old-behaviour assertion that should have been updated?
- Is `registerMetrics` also called anywhere else, such as the server entrypoint? A second call would register /metrics twice and throw at startup.
- Should deliveries of legacy events with a null request id still send an x-request-id header, or is omitting it intended?

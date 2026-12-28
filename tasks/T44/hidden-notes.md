# T44 hidden tests (hidden/tracing.test.ts)

Shape: observability audit with no locations (D160, T37 shape per D163(d)): four findings across the API layer, the
core (audit, events, a migration), the job runner, the webhooks module, the client and the CLI. Seams: X22 (the
anonymous actor cannot be told apart in the audit trail) widened into the whole trace story, plus unseeded facts found
while reading: the request line is at debug with the raw URL, `/metrics` is documented in the README and tested in
isolation but never registered in `buildApp`, events have no request id, the job handlers pass `null` as request id,
deliveries carry nothing that names a request.

| Test | Prompt sentence |
| --- | --- |
| L logs one info line per request with the request id, the templated route, the status, the duration and the actor | finding 1, the field list |
| L logs anonymous, refused and unknown requests too, once each | finding 1, "including a refused one ... an unknown route ... and the public routes" |
| L [keeps] every response carries the request id header | the README sentence that already holds |
| L puts the request id in every error body so a caller can quote it (401, 404 unknown route, 400, 404 row, 409) | finding 1, "Every error body carries the request id" |
| L serves request metrics on the documented route | finding 1, last sentence |
| T stamps every event of a request with its request id, and keeps it through a republish; `GET /events?requestId=` | finding 2 |
| T lists audit rows by request id | finding 2, the query parameter |
| T [keeps] a request without a request id header still gets one, and every audit row of the request carries it | base behaviour |
| T stamps the audit rows a job writes with the job id and a job actor (materialize job through the queue) | finding 2, "written while a background job runs" |
| T keeps the request id of a run started over HTTP on everything the run writes | finding 2, last sentence |
| W sends the request id and the delivery id with the event, in the headers and in the body, and records the id on the delivery; the signature still verifies | finding 3 |
| W traces a ping and a failed delivery to the request that asked for them | finding 3, "including a ping and a failed one" |
| C sends a fresh request id on every call unless the caller supplies one, and the server keeps it | finding 4 |
| C reports the request id on a failed call (404 and 400) | finding 4 |
| C prints the request id with a command line failure | finding 4, last sentence |

Base run: 13 of 15 fail; the two `[keeps]` tests pass on base and on the reference. The log tests build their own
app with `createLogger('info', createMemorySink())` and parse the `key=json` suffix of the logger's lines, so they
depend on the logger's existing line format and on nothing else. The job test runs the materialize job through a
`JobQueue` with the SQLite store, as the visible jobs test does. The client tests inject a `fetch` spy through the
client's own `fetch` option.

One visible test pins the old state and is named in `referenceFiles` (D163(d)): `test/api/metrics.test.ts`
registers the metrics plugin by hand on a built app, which becomes a duplicate route once the app registers it.

## Reference (reference.patch, 20 files)

- `src/shared/trace.ts`: `AsyncLocalStorage` with `runWithTrace(requestId, fn)` and `currentRequestId()`. The app
  enters it in a callback-style `onRequest` hook; the job queue runs every handler inside `runWithTrace(job.id)`.
- `src/api/app.ts`: the request line at info with `route`, `actorId`; `registerMetrics(app)`. Error handler: `error.requestId`
  on both handlers, `route` in the 5xx log line. `ErrorBody` gains the optional field.
- `src/core/events.ts`: `requestId` column read and written (`currentRequestId()`), `byRequestId`; `src/core/audit.ts`:
  default request id from the trace and a `requestId` filter; both routes take `requestId`. `src/core/tracing.ts`,
  migration 103: `request_id` on `domain_events` and `webhook_deliveries`, one index.
- Job handlers pass `job.jobId` as request id. Webhooks: `createDelivery(..., requestId)`, headers `x-request-id` and
  `x-ledger-delivery`, `requestId` in the signed body, on the delivery row and on the ping event.
- Client: `x-request-id` per call (`??= randomUUID()`), `ClientError.requestId` from the response header; CLI prints it.
- README (error shape, tracing paragraph) and CONVENTIONS §8 Tracing (code style becomes §9).

## Predicted failure reason (D151)

See `predictedFailure` in scope.json.

## Blind reviews 7 and 8 (24 Nov)

Review 8: the HTTP-run test sent `asOf` in the body of `run-due` (the route reads the query); it sends the query now.
The log tests depend on the logger's `key=value` suffix, so the prompt now says the line is written through the
project's logger as `key=value` fields. Noted, not changed: `test/core/core.test.ts` and `test/shared/shared.test.ts`
pin `AppError.toBody()`; the natural fix adds `requestId` in the error handler, as the reference does, so they were
not named.

## fourth-01 (23 Dec, D180)

`test/core/core.test.ts` is named. In fourth-01 the T44 miss in every arm (B 2, E 1, E-fg 1, E-lean 4, E-plan 3)
was the same edit: the outbox `publish` signature gains a request id and the agent updates the two calls at lines
69 to 76 of the core test to the new arity. The tampering rule counted that as a miss while the hidden tests
passed. Named cells that already ran stay as graded in their batch; a regrade applies the new list.

## V1b (24 Nov)

A 3 of 5: s2 and s3 passed 15 of 15 hidden tests and missed on the tampering rule for one changed line in
`test/api/openapi.test.ts` (the `GET /metrics` optional entry removed after documenting the route). The file is named in
`referenceFiles` from now on (D167, same reasoning as D163 b); the rule is unchanged.

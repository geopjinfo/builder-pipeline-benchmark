# Run B-T37-s4

Arm B (plain) · task T37 (security-audit) · seed 4 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 443/443 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 43 | record.json turns |
| Wall time (agent) | 7.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 82 / 38154 / 3496912 / 119596 | record.json tokens |
| Cost | $1.21 | record.json costUsd (harness transcript) |
| Diff | +585 −172 in 42 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/core/migrations.ts, src/modules/categories/openapi.ts, src/modules/entity-refs.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: src/core/migrations.ts; patch size ratio 1.72 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/rate-limit.test.ts (3 to 7 tests); test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 7 tests); test/modules/attachments.test.ts (13 to 15 tests); test/modules/notes.test.ts (12 to 14 tests); test/modules/webhooks.test.ts (12 to 16 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 42 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.21 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.01 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/shared/shared.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close security review: guard every route, hide webhook secrets and add rotation, check entity refs, add rate limits | record.json agentCommits |

## Hidden tests by name

- pass refuses a viewer on category updates and deletes, and lets an operator through
- pass refuses a viewer on every tag write, including attach and detach
- pass refuses a viewer on note creation and the note batch
- pass refuses a viewer on run-due and lets an operator run it
- pass refuses a viewer on every documented write operation and refuses no documented read
- pass returns the secret once, on creation, and on no read or update afterwards
- pass describes the webhook without a secret in the OpenAPI document
- pass keeps the secret out of the audit trail
- pass rotates the secret on request: the new one signs, the old one no longer does
- pass treats rotation as a write: viewer forbidden, unknown id 404, malformed id 400, audited without the secret
- pass refuses an attachment whose entity does not exist, for every entity type, and accepts one that does
- pass refuses an attachment whose id belongs to a row of another type
- pass writes no attachment of a batch when one row points nowhere
- pass refuses a note whose entity does not exist, for every entity type, and accepts one that does
- pass writes no note of a batch when one row points nowhere
- pass limits writes per key per minute with the catalogue code and headers, never reads, and resets with the window
- pass keeps one budget per key: another key is not affected, nor is a key by a forged key that ends the same way
- pass throttles failed authentication per client address and leaves valid keys from that address alone
- pass never limits the public routes
- pass [keeps] is off when the app is built without a limit, as the tests build it
- pass reads the production limits from the environment with the documented defaults
- pass treats a limit of zero as off for that limit alone

## Regressions

none

## Judge (blind)

Summary: The change closes all four findings with a sound design: route-level permissions plus an onRoute guard, secrets removed from the model, schema, audit and reads (with a scrub migration), a shared entity-existence check inside the transaction, and key-id and address-scoped limiters. The remaining issues are minor: a permissions sweep that skips operations missing x-permission, an unrequested change to integer parsing for all environment variables, an empty-secret signing fallback, and the dropped ratelimit-reset header.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | The viewer-write sweep silently skips operations that have no x-permission in the API document | `if (operation['x-permission'] === undefined) continue;` | The task covers every non-GET operation in the document. The doc's x-permission is hand-written and separate from the route's config.permission, so an operation missing it (as several were before this change) passes this test unchecked. The test should fail on a non-GET operation without x-permission, and ideally compare it with the route's permission. |
| P2 | readInteger was rewritten for every variable, not just the new ones | `const parsed = Number(raw.trim());
  if (!Number.isInteger(parsed) \|\| parsed < 0) {` | PORT, JOB_POLL_INTERVAL_MS and JOB_CONCURRENCY now reject values such as '8080abc' that were accepted before, which is a change to existing behaviour. A whitespace-only value trims to '' and `Number('')` is 0, so it turns a rate limit off silently. '1e3' and '0x10' are also accepted. A stricter check such as /^\d+$/ scoped to the new variables would avoid this. |
| P2 | A missing webhook secret falls back to signing with an empty string | `'x-ledger-signature': signPayload(this.deps.repos.webhooks.secretOf(hook.id) ?? '', timestamp, body),` | If the row vanishes between load and delivery, the delivery is sent with a valid-looking HMAC over an empty key, which any receiver can forge. It would be safer to skip or fail the delivery. |
| P2 | The ratelimit-reset header and the exported registerRateLimit plugin were removed without being asked | `-  reply.header('ratelimit-reset', String(Math.ceil((decision.resetAt - Date.now()) / 1000)));` | The task asks for ratelimit-limit and ratelimit-remaining on writes and says to keep everything else as it is. The old reset value mixed Date.now() with the injected clock, so fixing it was reasonable. Deleting the header changes the response contract for clients, and the change is not mentioned in the docs. |
| nit | The wrong-type case is skipped for notes of type account | `if (entityType !== 'account') {` | The note path for entityType account with the id of another row type (an entry, say) is never tested, although the task says wrong-type ids must be refused for every type. |

Acceptance points:

- met: F1: a viewer is refused with 403 forbidden on every documented non-GET operation and on no documented read (Routes gain config: `app.patch('/categories/:id', { config: { permission: 'categories:write' } }, ...)`, likewise for tags (including attach/detach), `POST /notes`, `/notes/batch` and `POST /recurring-rules/run-due`. Test 'refuses a viewer on every documented write and on no documented read; an operator passes everywhere' sweeps the API document. Caveat: that sweep skips any operation without an x-permission entry (see findings).)
- met: F1: an operator is allowed on all of them (Same sweep: `assert.notEqual(operator.statusCode, 403, ...)` for every operation except api-keys ones.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', assertRouteGuarded)` throws 'declares neither config.permission nor config.public'; `authorize` now does `throw new ForbiddenError('This route declares no permission')`; tests 'has no route without a permission entry' and 'refuses to register a route that declares neither...'.)
- met: F2: secret shown once in the single and batch create replies (`create(...): CreatedWebhook`, `createMany(...): CreatedWebhook[]`; test 'shows the secret only in the reply that creates the webhook, single and batch'.)
- met: F2: no read, list, update reply, API document or audit row carries the secret (including older audit rows) (`secret` removed from `Webhook`, `columns` and the OpenAPI `Webhook` schema; create audits `after: visible`; `scrubWebhookAuditMigration` (version 103) runs `json_remove(... '$.secret')`; tests check reads, list, PATCH, /openapi.json, audit, and the scrub migration.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }; new secret signs deliveries and the test ping, old one does not; signature scheme unchanged (`return { id, secret }`; delivery uses `signPayload(this.deps.repos.webhooks.secretOf(hook.id) ?? '', timestamp, body)`; test compares `x-ledger-signature` with `sign(body.secret)` and not `sign(hook.secret)`.)
- met: F2: rotation is a write: viewer 403, unknown id 404, malformed id 400, audited without the secret, documented with its permission (`{ config: { permission: 'webhooks:write' } }`; `action: 'webhook.secret_rotated'` with before/after built from `this.get(...)`; OpenAPI path with `'x-permission': 'webhooks:write'`; test 'refuses a viewer, answers 404 ... 400 ... documents the route'.)
- met: F3: attachment or note with a missing entity or an entity of another type is refused with 400 validation_error and an issue at path entityId, for every accepted type; batch with a bad row writes nothing; valid ones still accepted (`assertEntityExists(...)` throws `ValidationError('Invalid entity reference', [{ path: 'entityId', ... }])` inside the transaction in both services; tests 'refuses an entity that does not exist or belongs to another type, for every type' and 'writes nothing from a batch with one bad row' for attachments and notes.)
- met: F4: config reads RATE_LIMIT_WRITES_PER_MINUTE (120) and RATE_LIMIT_FAILED_AUTH_PER_MINUTE (20), exposed as rateLimit.*; non-negative-integer check naming the variable; 0 turns it off (`rateLimit: { writesPerMinute: readInteger(env, 'RATE_LIMIT_WRITES_PER_MINUTE', ...), ... }`; shared test covers defaults, '0', and bad values '-1','abc','1.5','5x' matching the variable name; `make = (limit) => limit > 0 ? ... : undefined`.)
- met: F4: buildApp takes rateLimit: { writesPerMinute, failedAuthPerMinute }; without it nothing is limited and no header is sent (`limits: options.rateLimit && createRateLimits(options.rateLimit, clock)`; test 'app without rate limits' asserts 30 writes pass and `ratelimit-limit` is undefined.)
- met: F4: 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads never counted; one-minute windows that reset (`consume(...)` sets the headers and throws `RateLimitedError`; guard `isWriteMethod(request.method)`; test asserts 429, `retry-after` '60', reads return 200 with no `ratelimit-limit`, and `clock.advance(60_000)` resets.)
- met: F4: the write budget belongs to the key, a look-alike forged key never consumes it; failed auths are throttled per address and never affect a valid key (Writes bucket is `` `key:${key.id}` `` after authentication, failures use `` `ip:${request.ip}` ``; tests 'keeps one budget per key and never lets a forged look-alike key consume it' and 'throttles failed authentications per address without touching a valid key'.)
- met: F4: GET /health and GET /openapi.json are never limited (`if (request.routeOptions.config.public) { ...return; }` runs before any limiter; test 'never limits health and the API document'.)
- met: Existing tests kept or updated only where they assert changed behaviour; documentation in step; tests added (Helpers now create real entities; webhook tests strip `secret` before comparing; README, ARCHITECTURE, CONVENTIONS, ERROR_CODES, PERMISSIONS updated; new tests for all four findings.)

Questions a reviewer would ask:

- Failures are counted only when authentication fails, so once an address is over budget a correct guess still authenticates (200) while wrong guesses get 429. Is that intended? It matches 'never affect a valid key', but it means the throttle slows guessing without stopping it.
- Failed-auth buckets are keyed on request.ip. Is trustProxy configured for production? Behind a proxy every client may share one address, so one client could exhaust the budget for all of them.
- POST /webhooks accepts an Idempotency-Key (the client passes `idempotency-key`). Does IdempotencyStore keep the response body, and with it the secret, in the database and replay it? If so, is that acceptable under 'shown once'?
- Do domain events or the outbox payload for webhook.created or updated carry the webhook object? If they do, the secret could leave through event delivery.
- Do the operations for tag attach/detach and POST /recurring-rules/run-due already carry x-permission in the API document? The diff does not touch them, and the sweep would skip them if they do not.
- A viewer's refused (403) writes consume that key's write budget because the limiter runs before authorize. Is that intended?

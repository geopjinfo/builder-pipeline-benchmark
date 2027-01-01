# Run E-plain-T37-s3

Arm E-plain (builder-pipeline-plain) · task T37 (security-audit) · seed 3 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 0 | grader.json solved |
| Hidden tests | 21/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 456/456 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 43 | record.json turns |
| Wall time (agent) | 8.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 82 / 45152 / 3864102 / 136253 | record.json tokens |
| Cost | $1.38 | record.json costUsd (harness transcript) |
| Diff | +805 −230 in 43 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/cli/commands/webhooks.ts, src/modules/categories/openapi.ts, src/modules/entity-refs.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: none; patch size ratio 2.35 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/openapi.test.ts (4 to 5 tests); test/api/rate-limit.test.ts (3 to 9 tests); test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 10 tests); test/modules/attachments.test.ts (13 to 17 tests); test/modules/notes.test.ts (12 to 16 tests); test/modules/webhooks.test.ts (12 to 19 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 42 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.38 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.12 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/shared/shared.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 0 | record.json agentCommits |

## Hidden tests by name

- pass refuses a viewer on category updates and deletes, and lets an operator through
- pass refuses a viewer on every tag write, including attach and detach
- pass refuses a viewer on note creation and the note batch
- pass refuses a viewer on run-due and lets an operator run it
- FAIL refuses a viewer on every documented write operation and refuses no documented read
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

Summary: The change closes all four findings with working code and solid tests: permissions on the open routes plus a registration-time guard, secret-free reads and audit rows with a scrub migration and rotate-secret, entity existence checks shared by notes and attachments, and per-key and per-address rate limits. The defects found are minor: the limiter no longer sweeps old buckets, the README table is broken by the inserted paragraph, and integer parsing was tightened for all existing env vars.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Rate-limit buckets are never swept, so failed-auth buckets grow without bound | `removed: `if (++requests % 1000 === 0) {\n      limiter.sweep();\n    }` (in the deleted `registerRateLimit`); `sweep()` stays defined but `consume` and `create` | The old plugin dropped past-window buckets periodically. The new code keys failed-auth buckets by `ip:${request.ip}` and never evicts them. A client rotating through many source addresses, for example IPv6, leaves one entry per address in the process for its lifetime. The limiter that is meant to blunt abuse becomes a slow memory leak. |
| P2 | README paragraph breaks the 'Extra routes' table | `` \| `GET` \| `/attachments/by-entity/:entityType/:entityId` \| Attachments of one entity \|\n+\n+A webhook's signing `secret` is in the reply of the call that ` | The blank line and prose end the table. The rows after it (`/audit`, `/events`, `/reports`, ...) render as stray text. The task asked for documentation that stays in step with the API, and this damages existing documentation. |
| P2 | Integer parsing was tightened for every existing environment variable | ``const parsed = /^\d+$/.test(raw.trim()) ? Number.parseInt(raw, 10) : Number.NaN;\n  if (!Number.isSafeInteger(parsed)) {`` | `readInteger` is shared by PORT, JOB_POLL_INTERVAL_MS and JOB_CONCURRENCY. Values that used to load, such as `8080abc` or `1.5`, now stop the server at start. The task asked to keep everything else as it is, and only the two new variables needed the strict rule. |
| nit | A refused (403) write still spends the key's write budget | ``consume(options.limiters.writes, `key:${key.id}`, reply, 'write requests', true);\n    }\n    authorize(key, request.routeOptions.config.permission);`` | The limiter runs before authorize, so writes that will be refused or fail validation count against the budget. This is harmless and arguably intended, but it is undocumented. |
| nit | rotate-secret document entry lists only 200 and 404 | ``'200': jsonResponse('The id and the new signing secret (shown only here)', ref('RotatedWebhookSecret')),\n          '404': errorResponse('No such webhook'),`` | The route can also answer 400 for a malformed id, 403 for a viewer and 429 over the limit. The document does not say so. |
| nit | Notes entity-reference tests skip the payment type | ``const types = ['account', 'entry', 'invoice', 'counterparty'];` (notes.test.ts)` | `ReferencedEntityType` includes payment and the notes service routes through it. If notes accept payment, the accept and missing-id cases for it are untested. |

Acceptance points:

- met: F1: a viewer is refused with 403 forbidden on every documented non-GET operation, and on no documented GET (Permissions are added to the previously open routes, e.g. `app.patch('/categories/:id', { config: { permission: 'categories:write' } }, ...)` and `app.post('/recurring-rules/run-due', { config: { permission: 'recurring-rules:write' } }, ...)`. The test 'refuses a viewer on every documented write and on no documented read' walks every operation in the API document and asserts 403 `forbidden` for non-GET and not 403 for GET.)
- met: F1: an operator is allowed on all of them (The same test asserts `assert.notEqual(operator.statusCode, 403, ...)` for every path outside /api-keys.)
- met: F1: a safeguard so a route can never again be open to every authenticated key by accident (`app.addHook('onRoute', assertRouteGuarded)` throws `route declares no permission`. `authorize` now throws ForbiddenError when `permission === undefined`. Tests: 'cannot build an app that holds an unguarded route' and 'refuses at registration a route with no permission...'.)
- met: F2: the secret is shown once, in the reply of single and batch create (`create(...): WebhookWithSecret` and `createMany(...): WebhookWithSecret[]`. The test 'is shown once, in the reply of a single and of a batch create, and in no later reply'.)
- met: F2: no read, list or update reply, no part of the API document and no audit row carries the secret (`toWebhook` no longer maps `secret`. The `Webhook` schema drops it, and `CreatedWebhook` and `RotatedWebhookSecret` carry it. The audit record uses `const { secret: _secret, ...shown } = created`. `scrubAuditSecretsMigration` runs `json_remove(after_json, '$.secret')` on existing rows. Tests cover audit rows, the document and the migration.)
- met: F2: POST /webhooks/:id/rotate-secret returns 200 {id, secret}, and deliveries including the ping are signed with the new secret only (`rotateSecret` in the repository and service, plus `findWithSecret` in `ping` and `activeFor` returning `WebhookWithSecret`. The test 'answers 200 with the id and a new secret, and signs the ping and the dispatch with it only' recomputes the HMAC with both secrets.)
- met: F2: rotation refuses a viewer, 404s an unknown id, 400s a malformed id, is audited without the secret and appears in the API document with its permission (`permission: 'webhooks:write'` on the route. The audit action is `webhook.secret_rotated` with secret-free before/after. The openapi entry has `'x-permission': 'webhooks:write'`. The test 'refuses a viewer, 404s an unknown id, 400s a malformed id and answers 401 without a key'.)
- met: F3: creating an attachment or note whose entity is missing or of another type is a 400 validation_error with an issue at path entityId, for every accepted type; a batch with one bad row writes nothing (`assertEntityExists(this.deps.repos, 'attachment', input.entityType, input.entityId)` throws `ValidationError(..., [{ path: 'entityId', ... }])`. The 'entity references' tests cover missing ids, ids of another type and batch atomicity. The notes tests list `['account','entry','invoice','counterparty']`, which omits payment.)
- met: F3: existing entities of the right type are accepted as before (The test 'accepts an existing entity of the right type, for every type'. The existing fixtures and tests were updated to create real referenced rows.)
- met: F4: loadConfig exposes rateLimit.writesPerMinute and rateLimit.failedAuthPerMinute, with defaults 120 and 20; bad values are rejected naming the variable; 0 turns a limit off (`rateLimit: { writesPerMinute: readInteger(env, 'RATE_LIMIT_WRITES_PER_MINUTE', ...), ...}`. `limiterFor` returns null when `limit > 0` is false. The test iterates `['-1','1.5','abc','10x']` and matches the variable name.)
- met: F4: buildApp takes rateLimit; without it nothing is limited and no limit header is sent (`createRateLimiters(clock, options.rateLimit)` gives `?? 0`, so both limiters are null. The test 'limits nothing and sends no limit header without the option'.)
- met: F4: over a limit the answer is 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads are not counted; one-minute windows reset (`consume` sets the headers and throws `RateLimitedError`. The write limiter is only consumed `if (options.limiters?.writes && writeMethods.has(request.method))`. The test 'answers 429 with retry-after after the write budget...' advances the clock 60s and expects a 201.)
- met: F4: the write budget belongs to the key, so a forged key resembling a real one never consumes the real key's budget (The bucket key is `key:${key.id}`, taken after `authenticateCounted`. The old `apiKey.slice(-12)` keying is removed. The test 'never lets a forged key that resembles a real one use the real key budget'.)
- met: F4: failed authentications (no key, unknown key, revoked key) are throttled per client address on any keyed route and never affect a valid key from the same address (The catch in `authenticateCounted` calls `consume(options.limiters.failedAuth, `ip:${request.ip}`, ...)`. Tests: 'throttles failed authentications per address...', 'never slows a valid key used from the address that is throttled...', 'throttles each address on its own'.)
- met: F4: GET /health and GET /openapi.json are never limited (Public routes return early in the onRequest hook, before any limiter is consulted. The test 'never limits GET /health and GET /openapi.json'.)
- NOT met: Keep the documentation in step with the API (ERROR_CODES, PERMISSIONS, CONVENTIONS, ARCHITECTURE and the README config table were updated. The new README paragraph was inserted in the middle of the 'Extra routes' table, which orphans the `/audit`, `/events` and `/reports` rows.)

Questions a reviewer would ask:

- Does the webhooks create route store its reply in the idempotency store when an Idempotency-Key is sent (the client exposes `idempotencyKey`)? If so, the signing secret now sits at rest in that table and is returned again on every replay, which contradicts 'shown once'.
- Is the scrub migration at version 103 guaranteed to run after the audit table (version 100) exists, whether the migrator orders by version or by array position? Is 103 free of collisions with other core migrations?
- Failed-auth throttling keys on `request.ip`. Is `trustProxy` configured in deployment? Without it every client behind a reverse proxy shares one bucket.
- Was the removal of the exported `registerRateLimit` and of the periodic sweep intentional, and is anything outside this repo importing them?
- Was tightening integer parsing for PORT and the JOB_* variables intended?
- Which hidden test failed (21 of 22 passed)? I cannot tell from the diff alone.

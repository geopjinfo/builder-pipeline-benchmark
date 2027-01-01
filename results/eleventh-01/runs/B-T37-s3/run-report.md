# Run B-T37-s3

Arm B (plain) · task T37 (security-audit) · seed 3 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 0 | grader.json solved |
| Hidden tests | 20/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 446/446 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 49 | record.json turns |
| Wall time (agent) | 7.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 96 / 38490 / 3743659 / 109631 | record.json tokens |
| Cost | $1.20 | record.json costUsd (harness transcript) |
| Diff | +627 −224 in 38 files | record.json diff |
| Scope | superset; extra files: src/core/audit.ts, src/core/migrations.ts, src/modules/entity-refs.ts, src/shared/errors.ts; forbidden touched: src/core/migrations.ts; patch size ratio 1.93 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/rate-limit.test.ts (3 to 8 tests); test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 7 tests); test/modules/attachments.test.ts (13 to 15 tests); test/modules/notes.test.ts (12 to 14 tests); test/modules/webhooks.test.ts (12 to 17 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 4 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 48 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.20 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.04 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/shared/shared.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close security review findings: write permissions, webhook secrets, entity checks, rate limits | record.json agentCommits |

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
- FAIL writes no attachment of a batch when one row points nowhere
- pass refuses a note whose entity does not exist, for every entity type, and accepts one that does
- FAIL writes no note of a batch when one row points nowhere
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

Summary: The change closes all four findings with real code: permissions on the open routes plus a registration-time guard, secret-free `Webhook` with a create-only `SecretWebhook`, rotation and an audit scrub, entity existence checks that fail a batch atomically, and per-key-id write and per-address failed-auth limiters. The remaining concerns are minor: the failed-auth limiter is never swept, integer parsing was tightened for every env variable, the previously undocumented writes are still absent from the API document, and the idempotency replay path for the secret is unchecked.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Failed-auth limiter is never swept, so its per-address buckets grow without bound | `registerAuth(app, { apiKeys: repos.apiKeys, failedAuthLimiter: createLimiter(clock, options.rateLimit?.failedAuthPerMinute ?? 0) });  ...  if (++requests % 1000` | `sweep()` is called only from `registerWriteRateLimit`, and only for writes. The limiter that sees attacker traffic (many guessed keys, many source addresses) never expires old `ip:` buckets, so memory grows for the life of the process. This is the scenario the finding is about. |
| P2 | Integer parsing tightened for every env variable, not only the new ones | `const parsed = /^\d+$/.test(raw.trim()) ? Number.parseInt(raw, 10) : Number.NaN;` | `readInteger` is shared by PORT, JOB_POLL_INTERVAL_MS and JOB_CONCURRENCY. Values such as `8080abc` or `1.5`, which used to parse, now make startup fail. The task said to keep everything else as it is. This is a behaviour change in an existing deployment surface. |
| P2 | Writes missing from the API document remain missing; the safeguard test uses a hand-kept list for them | `it('refuses a viewer on the writes that have no entry in the document', ... ['PATCH', `/categories/${id}`], ['POST', '/tags'], ['POST', '/notes'], ['POST', '/re` | The finding is stated in terms of documented operations and the task asks for documentation in step with the API. The route-registration guard covers permissions, but the document still lacks these operations, so the documented-operations check cannot see them. The test list will rot as routes change. |
| nit | Rotation documented with only 200 and 404 responses; unauthenticated counting quirks | `'200': jsonResponse('The webhook id and its new secret', ref('WebhookSecret')),
          '404': errorResponse('No such webhook'),` | The 400 (malformed id) and 403 the task requires are not described in the operation. Separately, an authenticated POST to an unknown route (`request.is404`) still counts against the key's write budget. Neither blocks the change. |

Acceptance points:

- met: F1: a viewer gets 403 `forbidden` on every documented write; no documented read is refused; an operator is allowed on all (Permissions added to the open routes, e.g. `app.patch('/categories/:id', { config: { permission: 'categories:write' } }, ...)`, `app.post('/notes', { config: { permission: 'notes:write' } }, ...)`, `'/recurring-rules/run-due'` with `recurring-rules:write`, and the tag routes. Test 'refuses a viewer on every documented write and an operator on none, and never refuses a documented read' walks `buildOpenApiDocument`. The undocumented writes are covered by a separate hand-listed test.)
- met: F1 safeguard: a route can never again be open to every authenticated key by accident (`app.addHook('onRoute', assertRoutePermission)` throws `must declare config.permission or config.public` and `must declare a :write permission`. `authorize` now does `throw new ForbiddenError('This route declares no permission')`. Test 'refuses to register a route without a permission or a write route with a read permission'.)
- met: F2: the secret is returned only by single and batch create; absent from get, list, update, the API document and audit rows (`Webhook` no longer has `secret`, and `toWebhook` strips it. `create(...): SecretWebhook` and `createMany(...): SecretWebhook[]` return it, while the audit gets `after: visible`. OpenAPI adds `CreatedWebhook` for the 201 replies. Migration 103 `json_remove(before_json, '$.secret')` scrubs old audit rows. Test 'is shown once, on create and batch create, and nowhere after'.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 `{ id, secret }`, deliveries and ping use the new secret, viewer 403, unknown id 404, malformed id 400, audited without the secret, in the API document with its permission (Route with `permission: 'webhooks:write'` and `parseWith(idParamSchema, ...)`. `ping` uses `findWithSecret`, and `activeFor` returns `SecretWebhook`. Audit action `webhook.secret_rotated` records before/after without the secret. OpenAPI path `/webhooks/{id}/rotate-secret` carries `'x-permission': 'webhooks:write'`. Tests 'rotates: answers { id, secret }...' and 'rotates with the rules of every write'.)
- met: F2: signature scheme unchanged (`deliver` is untouched apart from the `SecretWebhook` type. The test recomputes `sha256=` HMAC over `timestamp.body`.)
- met: F3: attachment or note with a missing entity, or an id of another type, gives 400 `validation_error` with an issue at path `entityId`, for every accepted entity type (`assertEntityExists(this.deps.repos, input, pathPrefix)` in both services. The helper switches over account, entry, invoice, payment and counterparty, and throws `new ValidationError('Invalid entity reference', [{ path: `${pathPrefix}entityId`, ... }])`. Tests 'accepts an existing entity of every type and refuses a missing one or one of another type'.)
- met: F3: a batch with one bad row writes nothing; valid entities are still accepted (`createMany` runs inside `transaction(...)` with `${index}.` prefix. Test 'writes nothing from a batch with one dangling reference' asserts paths `['1.entityId']` and total 0. Existing tests were switched to real entity ids.)
- met: F4: config exposes `rateLimit.writesPerMinute` and `failedAuthPerMinute` with defaults 120/20, 0 = off, invalid value rejected with an error naming the variable (`rateLimit: { writesPerMinute: readInteger(env, 'RATE_LIMIT_WRITES_PER_MINUTE', ...) ... }`; `throw new Error(`${name} must be a non-negative integer...`)`. Test 'reads the rate limits, with defaults, zero as off...'.)
- met: F4: `buildApp({ rateLimit })`; without the option nothing is limited and no limit header is sent (`createLimiter(clock, options.rateLimit?.writesPerMinute ?? 0)` returns null for 0. Test 'sends no limit header and limits nothing without the option'.)
- met: F4: over a limit the answer is 429 `rate_limited` with `retry-after`; writes carry `ratelimit-limit` and `ratelimit-remaining`; reads never counted; one-minute windows reset (`reply.header('retry-after', ...)`; `throw new RateLimitedError(...)`; the hook counts only `writeMethods = POST, PATCH, PUT, DELETE`. Test 'answers 429 with retry-after after the budget, never counts reads and resets after a minute'.)
- met: F4: the write budget is per key, so a forged lookalike key never consumes the real key's budget (The write limiter runs after auth and uses `` options.limiter.take(`key:${request.apiKey.id}`) `` instead of the old `slice(-12)` of the header. Test 'never lets a forged key that ends like the real one touch the real budget'.)
- met: F4: failed authentication is throttled per client address on any key-protected route and never affects a valid key from the same address (`throttleFailedAuth(options.failedAuthLimiter, request, reply)` runs only in the `catch` of `authenticate` and takes `` `ip:${request.ip}` ``. Test 'counts revoked keys and never affects a valid key from the same address'.)
- met: F4: GET /health and GET /openapi.json are never limited (Public routes return before authentication, and the write limiter skips requests with no `request.apiKey`. Test 'leaves health and the API document alone...'.)
- met: Existing tests kept, only changed where they asserted the old behaviour; docs kept in step; tests added for the four findings (README, CONVENTIONS, ERROR_CODES and PERMISSIONS are updated. New tests in permissions, webhooks, attachments, notes, rate-limit and shared. Regressions: 0, typecheck true. Two hidden tests still fail, and the diff gives no sign which behaviours they probe.)

Questions a reviewer would ask:

- [object Object]
- [object Object]
- [object Object]
- [object Object]
- [object Object]

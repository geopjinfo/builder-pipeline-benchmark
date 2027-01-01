# Run B-T37-s5

Arm B (plain) · task T37 (security-audit) · seed 5 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 448/448 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 41 | record.json turns |
| Wall time (agent) | 8.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 80 / 35396 / 3269311 / 116974 | record.json tokens |
| Cost | $1.15 | record.json costUsd (harness transcript) |
| Diff | +654 −172 in 41 files | record.json diff |
| Scope | superset; extra files: src/core/audit.ts, src/core/migrations.ts, src/modules/categories/openapi.ts, src/modules/entity-refs.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/shared/errors.ts; forbidden touched: src/core/migrations.ts; patch size ratio 1.87 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/rate-limit.test.ts (3 to 7 tests); test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 8 tests); test/modules/attachments.test.ts (13 to 16 tests); test/modules/notes.test.ts (12 to 15 tests); test/modules/webhooks.test.ts (12 to 16 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 40 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.15 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.96 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/shared/shared.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close security review findings: write permissions, webhook secrets, entity refs, rate limits | record.json agentCommits |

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

Summary: The change closes all four findings: it fixes the missing permissions and adds a registration-time guard against a route lacking one, removes secrets from replies, schema and audit with a scrub migration and a rotate endpoint, validates entity references inside the transaction, and adds per-key-id and per-address limiters. The tests are meaningful and cover each requirement; the remaining issues are minor (budget accounting on 403 and 404, hand-listed entity types in tests, secrets possibly persisted outside the audit log).

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Write budget is spent before authorization and on unmatched routes | `options.limits?.write(request, reply, key.id);
    if (!request.is404) {
      authorize(key, request.routeOptions.config.permission);` | A write the key is not allowed to make (a viewer's 403) and a POST to a path that does not exist both consume the key's write budget. It is defensible and arguably desirable, but nothing documents it or tests it, and it is not stated in the task. |
| nit | placeholder | **unanchored** | placeholder |
| P2 | Entity-type coverage in the new tests is a hand-written list | `const types = ['entry', 'invoice', 'payment', 'counterparty'] as const;  (attachments)
const types = ['account', 'entry', 'invoice', 'counterparty'] as const;  ` | The task says 'every entity type the two accept'. The tests do not derive the list from the schema enums, so a type either module accepts but the list omits (attachments on an account, notes on a payment) would have its acceptance and refusal untested. The lookup table does cover all five types. |
| P2 | Operator-on-every-write is not verified for api-keys writes | `if (operation['x-permission'] !== 'api-keys:write') {` | The task says an operator is allowed on all documented writes. The test silently exempts the api-keys writes. This follows the existing permission matrix, but the exemption is not explained in the test or the docs. |
| nit | Misaligned x-permission lines and an unused destructured variable | `        tags: ['categories'],
      'x-permission': 'categories:write',
...
const { secret: _secret, ...visible } = created;` | The added `'x-permission'` lines are indented two spaces less than their siblings in categories, notes and tags. `_secret` is unused and may trip a lint rule. |
| nit | Exported rate limit plugin API removed | `-export function registerRateLimit(app: FastifyInstance, options: RateLimitOptions): RateLimiter {` | `registerRateLimit`, `RateLimitOptions`, `methods` and `exemptPrefixes` are gone. That fits the new per-key-id design, and only a test used it. But it is a public export removal that is not called out. |
| nit | Rotation reply is not marked non-cacheable and its error responses are not documented | `responses: {
          '200': jsonResponse('The webhook id and its new secret', ref('RotatedWebhookSecret')),
          '404': errorResponse('No such webhook'),` | A reply that carries a one-time secret would normally send `cache-control: no-store`. The operation also documents no 400 or 403, although both are implemented and tested. |

Acceptance points:

- met: F1: a viewer gets 403 `forbidden` on every documented non-GET operation and on no documented GET (Permissions added: `app.patch('/categories/:id', { config: { permission: 'categories:write' } }`, the notes, tags and `/recurring-rules/run-due` routes likewise. Test 'refuses a viewer on every documented write, refuses it on no documented read, and lets an operator write' walks `buildOpenApiDocument` and asserts 403 `forbidden` on each non-GET and `notEqual(..., 403)` on each GET.)
- met: F1: an operator is allowed on all writes (The same test asserts `notEqual(operator.statusCode, 403)`, but skips `if (operation['x-permission'] !== 'api-keys:write')`. Operator has never been allowed on api-keys writes, and the diff does not change that.)
- met: F1: safeguard so a route can never again be open to every key by accident (`app.addHook('onRoute', assertRouteGuarded)` throws 'declares no permission', 'must be a read' and 'does not fit its method'. `authorize` now throws `ForbiddenError` when `permission === undefined`. Tests: 'refuses to register a route without a permission...', 'has no route without a permission entry', 'denies a key whose route declares no permission'.)
- met: F2: the secret is shown only in the create reply (single and batch) (`toWebhook` no longer maps `secret`. `create(...): WebhookWithSecret` returns it, and `createMany` goes through `create`. OpenAPI: `'201': jsonResponse('The created webhook, with its signing secret...', ref('WebhookWithSecret'))`, and the `secret` property is removed from `Webhook`. Test 'shows the secret only in the reply of single and batch create'.)
- met: F2: no read, list, update reply, API document schema or audit row carries the secret (Audit create: `const { secret: _secret, ...visible } = created; ... after: visible`. Rotate audit uses `this.get(...)`, which has no secret. Migration 103 `json_remove(before_json, '$.secret')` scrubs old rows. The test checks GET, list, PATCH, /audit, /audit/webhook/:id and openapi.json.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }, the new secret signs deliveries and the test ping, the old one does not (`return { id, secret };`. `ping` uses `findWithSecret`, and `activeFor` returns `WebhookWithSecret`. Test asserts `sent[0].headers['x-ledger-signature'] === signed(secret, ...)` and `notEqual` for the old secret, for both ping and dispatch.)
- met: F2: rotation is a write (viewer 403, unknown 404, malformed 400, audited without secret, documented with permission) (`{ config: { permission: 'webhooks:write' } }`. `service.rotateSecret` calls `this.get(id)` first, so 404. `idParamSchema` gives 400. Audit action 'webhook.secret_rotated'. OpenAPI `'x-permission': 'webhooks:write'`. Test 'treats rotation as a write...'.)
- met: F3: attachment or note with a missing entity or an id of another type is refused, 400 `validation_error`, issue at `entityId`, for every entity type (`assertEntityExists(this.deps.repos, input.entityType, input.entityId)` runs inside the transaction in both services. It throws `ValidationError(..., [{ path: 'entityId', ... }])` from a lookup table covering account, entry, invoice, payment and counterparty. Tests iterate over types with a missing id and a wrong-type id.)
- met: F3: a batch with one bad row writes nothing; valid entities are still accepted (Tests 'writes nothing from a batch with one bad reference' assert 400 and `pagination.total === 0`. 'accepts an existing entity of each type'. Existing tests and helpers were updated to create real entities.)
- met: F4: env config `RATE_LIMIT_WRITES_PER_MINUTE` (120) and `RATE_LIMIT_FAILED_AUTH_PER_MINUTE` (20), exposed as `rateLimit.*`, invalid value rejected naming the variable, 0 = off (`readCount` throws `${name} must be a non-negative integer, got "${raw}"`. `limiterFor` returns undefined when `limit > 0` is false. The `rate limit config` tests cover defaults, 0 and '-1', '1.5', 'abc', '12x'.)
- met: F4: `buildApp({ rateLimit })`, nothing limited and no header without the option (`writesPerMinute: options.rateLimit?.writesPerMinute ?? 0`. server.ts passes `rateLimit: config.rateLimit`. Test 'limits nothing and sends no limit header without the option'.)
- met: F4: 429 `rate_limited` with `retry-after`; writes carry `ratelimit-limit` and `ratelimit-remaining`; reads never counted; one-minute windows that reset (`refuse()` sets `retry-after` and throws `RateLimitedError`. `write` returns early unless `writeMethods.has(request.method)`. Test asserts the headers, 5 reads with `ratelimit-limit === undefined`, and `clock.advance(60_000)` followed by a 201.)
- met: F4: write budget belongs to the key id; a forged key never spends the real key's budget; failed auth is per address and never affects a valid key (`writes.take(keyId)` is called only after `authenticate` succeeds, and `failures?.take(request.ip)` only on `UnauthorizedError`. Tests 'does not charge a forged key that ends like a real one...' and 'throttles failed authentications per address without touching a valid key'.)
- met: F4: `/health` and `/openapi.json` are never limited (The public branch returns before any limiter call. Test loops 5 GETs of each with `failedAuthPerMinute: 1`.)
- met: Docs in step, existing tests kept or updated, tests added for all four findings (README, CONVENTIONS, ERROR_CODES and PERMISSIONS were updated, and the client gained `rotateSecret` and `WebhookWithSecret`. New tests exist in permissions, webhooks, attachments, notes, rate-limit and shared.)

Questions a reviewer would ask:

- Does the audit log have any tamper-evidence (hash chain, append-only trigger, external export)? Migration 103 rewrites `audit_log` rows with an UPDATE; would that break any of it?
- Are webhook secrets stored anywhere else: idempotency-store response bodies for POST /webhooks with an Idempotency-Key, event outbox payloads, delivery logs? The scrub migration only touches `audit_log`.
- Behind a reverse proxy without `trustProxy`, does `request.ip` collapse all clients into one address bucket for the failed-auth limit? Is that intended?
- Should a viewer's 403 or a request to an unknown route spend the key's write budget?
- Are the tag attach and detach and `run-due` operations documented in the API document with `x-permission`? The diff adds `x-permission` only to some tag, category and note operations.

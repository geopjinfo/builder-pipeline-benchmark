# Run E-T37-s3

Arm E (builder-pipeline) · task T37 (security-audit) · seed 3 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 449/449 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 46 | record.json turns |
| Wall time (agent) | 10.8 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 88 / 43703 / 4944667 / 149860 | record.json tokens |
| Cost | $1.68 | record.json costUsd (harness transcript) |
| Diff | +783 −166 in 43 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/api/openapi/types.ts, src/cli/commands/webhooks.ts, src/core/migrations.ts, src/modules/categories/openapi.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: src/core/migrations.ts; patch size ratio 2.15 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/rate-limit.test.ts (3 to 7 tests); test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 4 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 52 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.68 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.37 · security-auditor 0.11 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 0 | record.json agentCommits |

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

Summary: The change closes all four findings with matching code, tests and docs. Permissions are declared on the open routes and enforced twice (registration check plus fail-closed `authorize`). The secret is split into `Webhook` and `StoredWebhook` with an audit scrub migration, `assertEntity` runs inside the transaction, and the limiters key on the key row and the client address. The open concerns are unverified surroundings (the `onRoute` option used by one test, idempotency replay storing the secret, `Webhook` possibly being `additionalProperties: false` under the allOf) and the proxy-address behaviour of the failed-auth limit, none of which shows a break in the visible code.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Failed-auth throttle keys on request.ip with no visible trust-proxy handling | `const decision = limiters.failedAuth.take(`ip:${request.ip}`);` | Behind a reverse proxy without Fastify trustProxy, every client shares the proxy's address. A guessing client can then lock out all unauthenticated callers, including legitimate callers presenting a revoked key. With trustProxy on, the address depends on a forwarded header. Neither case is documented or tested. |
| nit | Leftover dead code in the new test file | `void createAccount;
...
    const db = openMemoryDatabase();
    const bare = Fastify({ logger: false });` | `createAccount` is imported and used elsewhere, so the `void` line is noise. The `db` opened in the safeguard test is never used by `bare`. |
| nit | rotate-secret documents only 200 and 404 | `'200': jsonResponse('The webhook id and its new signing secret', ref('RotatedWebhookSecret')),
          '404': errorResponse('No such webhook'),` | The route also answers 400 for a malformed id and 403/401, which the task lists. Other operations in the document may omit these too, so this is minor. |

Acceptance points:

- met: F1: viewer gets 403 forbidden on every documented non-GET operation, no documented read is refused, operator allowed (Added `{ config: { permission: 'categories:write' } }` / `'tags:write'` / `'notes:write'` / `'recurring-rules:write'` on the previously open PATCH/DELETE categories, tag writes, tag attach/detach, notes, notes batch and run-due. `x-permission` added to the matching openapi entries. Tests: 'refuses a viewer with 403 on every documented write...', 'lets a viewer read every documented GET'.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', ... assertRouteGuarded(...))` throws for a route with neither `config.permission` nor `config.public`, and for a method/permission mismatch. `authorize` now does `throw new ForbiddenError('This route declares no permission')`. Test: 'the safeguard: a route with no permission cannot be registered, and authorize fails closed'.)
- met: F2: secret appears only in single and batch create replies (`toWebhook` strips the secret; `create(...): StoredWebhook` and `createMany(...): StoredWebhook[]` return it; the openapi create replies use `ref('CreatedWebhook')`. Test: 'shows the secret in the create replies only'.)
- met: F2: no secret in read, list, update replies, the API document or audit rows (`const { secret: _secret, ...visible } = created;` goes to `audit.record({... after: visible ...})`. The `secret` property and its `required` entry are removed from the `Webhook` schema. Migration 103 scrubs old rows with `json_remove(before_json, '$.secret')`. Tests: 'keeps the secret out of the API document and of every audit row', 'scrubs secrets from audit rows written before the fix'.)
- met: F2: POST /webhooks/:id/rotate-secret returns 200 { id, secret }; deliveries and ping use the new secret; viewer 403, unknown 404, malformed 400; audited without the secret; documented with permission (Route `app.post('/webhooks/:id/rotate-secret', { config: { permission: 'webhooks:write' } }...`. `ping` uses `findStored`, `activeFor` returns `StoredWebhook`. Audit action `webhook.secret_rotated` with `before: existing, after`, both secret-free. Openapi `'x-permission': 'webhooks:write'`. Test 'rotates: 200 { id, secret }...' compares the HMAC against the new and old secret.)
- met: F3: attachment/note with missing entity or id of another type gives 400 validation_error with issue at path entityId, for every accepted type; a bad batch writes nothing (`assertEntity` maps entry/invoice/payment/counterparty (attachments) and account/entry/invoice/counterparty (notes) to `repos.X.exists`, throws `ValidationError(... [{ path: 'entityId', ...}])` inside `transaction(...)`. Tests per route: accepts existing of each type, refuses missing id and other-type id, 'a batch with one bad row writes nothing'.)
- met: F4: config reads RATE_LIMIT_WRITES_PER_MINUTE (120) and RATE_LIMIT_FAILED_AUTH_PER_MINUTE (20) into rateLimit.*, rejects non-negative-integer values naming the variable, 0 turns off (`readStrictInteger` with `/^\d+$/` and the message `${name} must be a non-negative integer`; `createRateLimiters` returns null for a limit of 0. Test 'rejects a value that is not a non-negative integer, naming the variable'.)
- met: F4: buildApp takes rateLimit; without it nothing is limited and no limit header is sent (`...(options.rateLimit ? { rateLimiters: createRateLimiters(clock, options.rateLimit) } : {})`; test 'sends no limit header and limits nothing without the option or with 0'. `server.ts` passes `rateLimit: config.rateLimit`.)
- met: F4: 429 rate_limited with retry-after; writes carry ratelimit-limit/remaining; reads not counted; one-minute windows reset (`setRateLimitHeaders` then `reply.header('retry-after', ...)` and `RateLimitedError`; `writeMethods` is POST/PATCH/PUT/DELETE only. Test 'answers 429 ... and never counts reads' advances the clock 60s and gets 201.)
- met: F4: write budget belongs to the key row; a forged look-alike key never consumes it; failed auth is per address and never affects a valid key; health and openapi never limited (`limiters.writes.take(`key:${key.id}`)` and `limiters.failedAuth.take(`ip:${request.ip}`)` only inside the catch of `authenticate`. Public routes return before any limiter. Tests 'never spends the budget of a real key on a forged key...', 'throttles failed authentications per address...', 'never limits health or the document'.)
- met: Existing tests kept, tests asserting old behaviour updated, docs in step, tests added for the four findings (permissions.test.ts known-open list replaced with `assert.deepEqual(openRoutes(), [])`; fixtures use `createEntityFor`; README, PERMISSIONS.md, CONVENTIONS.md, ERROR_CODES.md and ARCHITECTURE.md updated; new `test/integration/security-findings.test.ts`.)

Questions a reviewer would ask:

- The test passes `onRoute(route) {...}` to `buildApp`, but the `BuildAppOptions` shown has no such option. Does it exist in the code outside the diff? If not, `seen` stays empty and `seen.length > 100` cannot hold, so the 'every route the real app registers is guarded' test would not check anything.
- `CreatedWebhook` is `allOf: [ref('Webhook'), { ... secret ... }]`. Does the `Webhook` schema set `additionalProperties: false`? If so, the allOf is unsatisfiable for any reply that carries `secret`, and the document would mis-describe the create reply.
- Does `IdempotencyStore` persist and replay the response body for `POST /webhooks` with an `Idempotency-Key`? If it does, the secret is now stored in the idempotency table and returned again on replay. Is that intended?
- Does the events outbox or any other table hold a copy of the secret that the 103 scrub does not cover? Is the audit table append-only or hash-chained in a way the in-place `UPDATE audit_log` would break?
- Is `RateLimiter` safe if `buildApp` is given a fractional `writesPerMinute` below 1? `createRateLimiters` passes any limit > 0 and the constructor throws `RangeError` for limit < 1. Config input is always an integer, but direct callers are not.

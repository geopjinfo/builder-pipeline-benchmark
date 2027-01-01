# Run E-plain-T37-s4

Arm E-plain (builder-pipeline-plain) · task T37 (security-audit) · seed 4 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 451/451 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 53 | record.json turns |
| Wall time (agent) | 8.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 100 / 48028 / 4991944 / 138042 | record.json tokens |
| Cost | $1.53 | record.json costUsd (harness transcript) |
| Diff | +749 −222 in 41 files | record.json diff |
| Scope | superset; extra files: src/core/migrations.ts, src/modules/categories/openapi.ts, src/modules/entity-reference.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: src/core/migrations.ts; patch size ratio 2.2 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/rate-limit.test.ts (3 to 8 tests); test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 10 tests); test/modules/attachments.test.ts (13 to 15 tests); test/modules/notes.test.ts (12 to 14 tests); test/modules/webhooks.test.ts (12 to 19 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 52 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.53 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.35 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/shared/shared.test.ts | grader.json visibleTestsExtended |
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

Summary: The change closes all four findings with a coherent design: a registration-time guard plus deny-by-default authorization, secrets moved to a separate stored type with a scrubbing migration and a rotate route, a shared entity-existence check inside the batch transaction, and key-id and address-keyed limiters. The tests cover each expected behaviour, and the remaining problems are minor: the document-driven permission test skips operations without `x-permission`, and the choices about budget ordering and address keying are unstated.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Viewer/operator sweep silently skips any documented operation that has no x-permission | ``const permission = operation['x-permission'];
          if (permission !== undefined) {
            found.push({ ... })`` | The test claims to cover every operation of the API document, and the test titled 'declares a permission on every non-public operation' only iterates operations that already have the field. A documented write that lacks `x-permission` is never exercised. The registration guard covers the route table, but the document-driven check would not notice the gap, and the earlier mistakes were exactly missing `x-permission` entries. |
| P2 | Write budget is spent before permission and validation checks | ``options.rateLimits?.countWrite(request, reply, key.id);
    if (!request.is404) {
      authorize(key, request.routeOptions.config.permission);`` | A viewer's refused writes, 404s and invalid bodies all consume the key's budget, and an over-budget viewer gets 429 instead of 403. The task only says writes are bounded, so this is defensible, but the order is an unstated choice. |
| P2 | Failed-auth bucket is keyed on request.ip with no mention of proxy trust | ``this.refuse(reply, this.failedAuth.take(`ip:${request.ip}`), 'failed authentications');`` | If the service runs behind a proxy without `trustProxy`, every client shares one address. One client guessing keys then makes every other anonymous or mistyped-key client get 429. A valid key is unaffected, but the deployment assumption is not documented. |
| nit | Public export registerRateLimit and its options removed | ``-export function registerRateLimit(app: FastifyInstance, options: RateLimitOptions): RateLimiter {`` | The replacement is `buildApp({ rateLimit })`, which is reasonable. Anything that imported the old plugin function or `methods`/`exemptPrefixes` breaks without a deprecation path. |
| nit | Stale generator comment and misaligned keys | ``/** OpenAPI fragment of the webhooks module. Generated from the field list; keep in step with schema.ts. */` and `      'x-permission': 'categories:write',`` | The Webhook schema is now hand-written and split from `CreatedWebhook`, so 'Generated' is no longer true. The added `x-permission` lines in categories, notes and tags are indented differently from their neighbours. |

Acceptance points:

- met: A viewer is refused with 403 forbidden on every documented write and on no documented read; an operator is allowed on all of them (Routes gain config, e.g. `app.patch('/categories/:id', { config: { permission: 'categories:write' } }, ...)`, and the same for tags, notes and `/recurring-rules/run-due`. OpenAPI gains `'x-permission': 'categories:write'` and the like. Test 'refuses a viewer on every write and on no read, and lets an operator through on every write'.)
- met: Safeguard: a route can never again be open to every authenticated key (`app.addHook('onRoute', requireDeclaredAccess)` throws `declares neither config.permission nor config.public`. `authorize` now does `throw new ForbiddenError('This route declares no permission')`. Tests: 'has no route that is open to every authenticated key', 'refuses at registration a route that declares neither...'.)
- met: The signing secret is shown once, in the create and batch-create replies (`create(...): StoredWebhook`, `createMany(...): StoredWebhook[]`; the OpenAPI replies use `ref('CreatedWebhook')`. Test 'shows the secret in the reply of create and batch create only'.)
- met: No read, list or update reply, no part of the API document and no audit row carries the secret (`toWebhook` drops `secret: row.secret`; the audit call uses `after: visible`; the `Webhook` schema loses `secret`; migration 103 does `json_remove(before_json, '$.secret')` on old audit rows. Tests: 'keeps the secret out of every audit row and out of the API document', 'scrubs the secret from audit rows written before...'.)
- met: POST /webhooks/:id/rotate-secret replaces the secret, answers 200 {id, secret}, and later deliveries (including ping) are signed with the new secret only (`rotateSecret` in the repository and service; `ping` uses `findStored`; `activeFor` returns `StoredWebhook`. Tests 'rotates the secret: ... old one stops signing' and 'signs dispatched deliveries with the rotated secret'.)
- met: Rotation is a write: viewer 403, unknown id 404, malformed id 400, audited without the secret, documented with its permission (Route config `permission: 'webhooks:write'`; `parseWith(idParamSchema...)`; audit action `webhook.secret_rotated` with `after: rotated.webhook`; OpenAPI path with `'x-permission': 'webhooks:write'`. Tests 'refuses a viewer, answers 404 and 400...' and 'documents the rotation with its permission'.)
- met: Keep the signature scheme as it is (The HMAC code in `deliver` is untouched; only the parameter type changes to `StoredWebhook`. The tests recompute `sha256=` over `timestamp.body`.)
- met: Attachment or note with a missing entity, or an id of another type, is a 400 validation_error with an issue at entityId, for every entity type; a batch with one bad row writes nothing (`assertEntityExists(...)` throws `ValidationError(..., [{ path: 'entityId', message: ... }])`. `createMany` runs inside a transaction. Tests 'refuses an entity that does not exist or belongs to another type, for every entity type' and 'writes nothing from a batch that holds a row for a missing entity'.)
- met: loadConfig exposes rateLimit.writesPerMinute and failedAuthPerMinute, with defaults 120 and 20; an invalid value is rejected with an error naming the variable; 0 turns the limit off (`readStrictInteger` throws `${name} must be a non-negative integer`; `createApiRateLimits` uses `limit > 0 ? ... : undefined`. Config tests.)
- met: buildApp takes rateLimit; without it nothing is limited and no header is sent (`...(options.rateLimit && { rateLimits: createApiRateLimits(...) })`; test 'turns a limit off with 0 and limits nothing without the option'.)
- met: Over a limit: 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads are not counted; one-minute windows reset (`countWrite` returns early unless the method is in `writeMethods`; it sets the headers and `refuse` sets retry-after. Tests assert `retry-after` '60' and '40', a read without a `ratelimit-limit` header, and reset after `clock.advance(60_000)`.)
- met: The write budget belongs to the key, not the presented bytes; failed authentication is throttled per address and does not touch a valid key (`this.writes.take(`key:${keyId}`)` uses the resolved id; `countFailedAuth` uses `ip:${request.ip}` only on `UnauthorizedError`. Tests 'keeps one budget per key and spends nothing from a forged key that ends the same way' and 'throttles failed authentications per address...'.)
- met: /health and /openapi.json are never limited (The `onRequest` hook returns for `config.public` before any limiter is called. Test 'does not limit health or the API document'.)
- met: Existing tests updated where they asserted old behaviour, docs kept in step, tests added for the four findings (README, CONVENTIONS, PERMISSIONS and ERROR_CODES are edited. The permissions, webhooks, attachments, notes, rate-limit and config tests are added or updated, and the helpers create real entities.)

Questions a reviewer would ask:

- Does the events outbox (webhook.created payloads, GET /events) or the idempotency store ever hold the created webhook including its secret? If so, the audit scrub does not cover those copies.
- POST /webhooks accepts an Idempotency-Key (the client sends one). Is the cached 201 body stored with the secret and replayed? Is that intended?
- Is spending the write budget before the permission and validation checks deliberate? Should a 403 write count?
- Is the service ever deployed behind a reverse proxy, and if so should `trustProxy` be set for the per-address failed-auth limit?
- `/recurring-rules/run-due` and the tag attach and detach routes are not in the API document. Should they be added so that 'every operation in the document' covers them, instead of the hardcoded route list in the test?
- Is an empty-string env value meant to fall back to the default rather than be rejected as 'not a non-negative integer'?

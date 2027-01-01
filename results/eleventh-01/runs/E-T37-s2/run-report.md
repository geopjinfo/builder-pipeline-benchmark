# Run E-T37-s2

Arm E (builder-pipeline) · task T37 (security-audit) · seed 2 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 445/445 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 39 | record.json turns |
| Wall time (agent) | 6.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 74 / 33062 / 3860658 / 132362 | record.json tokens |
| Cost | $1.25 | record.json costUsd (harness transcript) |
| Diff | +685 −204 in 39 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/cli/commands/webhooks.ts, src/core/audit.ts, src/core/migrations.ts, src/shared/errors.ts; forbidden touched: src/core/migrations.ts; patch size ratio 2.02 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/rate-limit.test.ts (3 to 7 tests); test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 7 tests); test/modules/attachments.test.ts (13 to 16 tests); test/modules/notes.test.ts (12 to 15 tests); test/modules/webhooks.test.ts (12 to 16 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 37 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.25 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.11 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: the missing permissions are added with a fail-closed `onRoute` guard, the secret is split out of the public type and rotation is added, entity existence is checked inside the create transaction, and the limits key on key id and client address. Tests cover each finding well; the main reservations are the unrequested tightening of shared integer parsing and some undocumented edge decisions around limiter accounting, proxy addresses and idempotency-cached secrets.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Integer parsing tightened for every environment variable, not just the new ones | `-  const parsed = Number.parseInt(raw, 10);
-  if (!Number.isFinite(parsed) \|\| parsed < 0) {
+  const parsed = Number(raw.trim());
+  if (!/^\s*\d+\s*$/.test(` | `readInteger` is shared with PORT, JOB_POLL_INTERVAL_MS and JOB_CONCURRENCY. Values such as `8080abc` or `1.5` were previously accepted via parseInt and are now startup errors. That is a behaviour change outside the four findings, against 'keep everything else as it is'. It is arguably an improvement, but it is neither called out nor tested for those variables. |
| P2 | Write budget is charged before authorization and on unknown paths | `options.limits?.noteWrite(request, reply, key.id);
    if (request.is404) {` | A viewer's refused (403) writes, and POSTs to nonexistent paths, consume the key's write budget. This is defensible (it throttles probing) but is not stated in the docs or covered by a test. |
| P2 | Failed-auth bucket keys on `request.ip` with no mention of proxy configuration | `const decision = this.failedAuth.take(`ip:${request.ip}`);` | Behind a reverse proxy without `trustProxy`, all clients share one address and one bucket, so a single attacker can lock out legitimate failed-auth retries for everyone. If `trustProxy` is enabled carelessly, the address is spoofable. Neither the README nor the architecture doc says which is assumed. |
| nit | Import placed first and unused destructured name | `+import * as scrub from '../../src/core/audit.js';
...
+  const { secret: _secret, ...rest } = stored;` | The namespace import with an odd alias sits above the other imports and is used once (`scrub.auditScrubMigration`). `_secret` may trip an unused-variable lint rule. |

Acceptance points:

- met: F1: a viewer gets 403 `forbidden` on every documented non-GET and on no documented GET; an operator is allowed on all (Added `{ config: { permission: 'categories:write' } }` to PATCH/DELETE /categories/:id, `tags:write` to all tag writes, `notes:write` to POST /notes and /notes/batch, and `recurring-rules:write` to POST /recurring-rules/run-due. Test 'refuses a viewer on every documented write and no documented read; an operator passes them all' walks `buildOpenApiDocument` and asserts 403 for viewer non-GET and `notEqual 403` for viewer GET and for operator.)
- met: F1: safeguard so a route can never again be open to every authenticated key by accident (`app.addHook('onRoute', ...)` throws `Route ... declares no config.permission and is not public`; `authorize` now does `throw new ForbiddenError('This route declares no permission')` instead of `return;`. Tests: 'has no route without a permission entry' and 'refuses to register a route that declares neither a permission nor public'.)
- met: F2: secret shown once in the single and batch create replies (`create(...): WebhookWithSecret` returns `{ ...toPublicWebhook(created), secret: created.secret }`; `createMany` maps `this.create`. Test asserts `typeof batch.json().data[0].secret === 'string'`.)
- met: F2: no read, list, update reply, no part of the API document and no audit row carries the secret (`get`/`list`/`getMany`/`update` return `toPublicWebhook(...)`; audit gets `after: toPublicWebhook(created)`; the `Webhook` schema drops `secret`; migration 103 `json_remove(before_json, '$.secret')` scrubs old rows. Tests check update/get/list/audit/openapi bodies for the secret and for `"secret"`, and the scrub migration.)
- met: F2: POST /webhooks/:id/rotate-secret replaces the secret and answers 200 `{ id, secret }` (Route `app.post('/webhooks/:id/rotate-secret', { config: { permission: 'webhooks:write' } }, ...)` returns `{ id, secret }`; test `assert.deepEqual(Object.keys(body).sort(), ['id', 'secret'])`.)
- met: F2: deliveries including the ping are signed with the new secret and the old one no longer signs; signature scheme unchanged (`ping` now uses `this.getStored(id)` and `deliver(hook: StoredWebhook, ...)`; HMAC code untouched. Test compares `x-ledger-signature` with `sign(body.secret)` and `notEqual` with `sign(hook.secret)`.)
- met: F2: rotation is a write (viewer 403), unknown id 404, malformed id 400, audited without secret, documented with its permission (Test 'refuses a viewer, 404s an unknown id, 400s a malformed id, and is documented with its permission'; audit action `webhook.secret_rotated` with `toPublicWebhook` before/after; openapi `'x-permission': 'webhooks:write'`.)
- met: F3: attachment/note whose entity does not exist or is of another type is 400 `validation_error` with an issue at path `entityId`, for every accepted entity type (`assertEntity` throws `new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])` with maps entry/invoice/payment/counterparty (attachments) and account/entry/invoice/counterparty (notes). Tests 'accepts an existing entity of every type and refuses a missing one' and 'refuses an id that belongs to a row of another type'.)
- met: F3: a batch with one bad row writes nothing; right-type entities still accepted (`assertEntity` runs inside `create`, which `createMany` calls inside a transaction; tests 'writes nothing when one row of a batch is invalid' assert total 0, and valid creates return 201.)
- met: F4: config reads RATE_LIMIT_WRITES_PER_MINUTE (120) and RATE_LIMIT_FAILED_AUTH_PER_MINUTE (20) into `rateLimit.*`; invalid value rejected with error naming the variable; 0 turns off (`rateLimit: { writesPerMinute: readInteger(env, 'RATE_LIMIT_WRITES_PER_MINUTE', ...), ... }`; error text `${name} must be a non-negative integer`; test covers defaults, 0, and bad values '-1','1.5','abc','10x'.)
- met: F4: `buildApp({ rateLimit })`; without it nothing limited and no limit header (`...(options.rateLimit ? { limits: new RequestLimits(clock, options.rateLimit) } : {})`; test 'limits nothing and sends no limit header without the option, and 0 turns a limit off'.)
- met: F4: over a limit 429 `rate_limited` with `retry-after`; writes carry `ratelimit-limit`/`ratelimit-remaining`; reads never counted; one-minute windows that reset (`reply.header('retry-after', ...)` then `throw new RateLimitedError(...)`; `setRateLimitHeaders` only in `noteWrite`, which returns early unless `writeMethods.has(request.method)`; `windowSeconds: 60`; test advances `clock.advance(60_000)` and sees 401 again.)
- met: F4: write budget belongs to the key, a forged lookalike never consumes the real key's budget (`this.writes.take(`key:${keyId}`)` is called only after `authenticate` succeeds (old `slice(-12)` keying removed). Test 'never charges a forged key that ends like a real one to the real key'.)
- met: F4: failed authentications throttled per client address (no key, unknown, revoked) on any key-requiring route, never affecting a valid key from the same address (`catch (error) { options.limits?.noteFailedAuth(request, reply); throw error; }` with bucket `ip:${request.ip}`; the bucket is consulted only on failure. Tests cover no-key, bad key, revoked key and a valid key from the same address still getting 200.)
- met: F4: /health and /openapi.json never limited (The `config.public` branch in `onRequest` returns before any limiter call; test requests both after the address is blocked and gets 200.)
- met: Existing tests updated only where they asserted old behaviour, docs kept in step, tests added for the four findings (Helpers `createEntityOfType` replace hard-coded fake ids; the permissions 'known open routes' test is replaced; README, ARCHITECTURE, CONVENTIONS, ERROR_CODES, PERMISSIONS are updated; client and CLI gain `rotateSecret`/`rotate-secret`; new tests in rate-limit, permissions, webhooks, notes, attachments, shared.)

Questions a reviewer would ask:

- Does the idempotency store keep the full create-webhook response body? If so, the secret persists in that table and is replayed on a repeated Idempotency-Key, and migration 103 does not scrub older cached rows. Is that intended?
- Does `webhook.created` or any other outbox event or delivery payload ever include the webhook row? The diff does not show the event payloads.
- Was the stricter `readInteger` for PORT and JOB_* intended, or should it be limited to the new variables?
- Should refused (403) and 404 requests count against a key's write budget?
- What proxy and `trustProxy` setting is assumed for per-address failed-auth throttling?
- Do the rotate-secret and other write operations document 403 and 429 responses in the API document, or only the permission?

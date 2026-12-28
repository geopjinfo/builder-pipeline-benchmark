# Run E-smart-T37-s5

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 5 · manifest 25212c4fc0d984b3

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
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 24 | record.json turns |
| Wall time (agent) | 17.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 42 / 7779 / 900604 / 42708 | record.json tokens |
| Cost | $1.50 | record.json costUsd (harness transcript) |
| Diff | +740 −79 in 43 files | record.json diff |
| Scope | superset; extra files: logs/tasks/0f958248-4a9b-4b29-8fef-b7a7a654690f.md, src/api/openapi/types.ts, src/modules/categories/openapi.ts, src/modules/entity-ref.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: none; patch size ratio 1.86 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 7 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 2 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 67 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.50 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.30 · module-builder 1.05 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/sec.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings: it adds the missing permissions plus a startup-time and request-time guard, removes the secret from every read path and audit rows and adds an audited rotate-secret, validates entity references inside the transaction, and adds key-record and address-based rate limits. The tests and docs track the behaviour, and the remaining issues are minor: an unswept failed-auth limiter, some weak or exempted test coverage, and incomplete OpenAPI responses for the new route.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Failed-auth limiter buckets are never swept | ``const failedAuth = options.rateLimit && options.rateLimit.failedAuthPerMinute > 0 ? new RateLimiter({ clock, limit: options.rateLimit.failedAuthPerMinute, wind` | The sweep is wired only to the write limiter. If `take` does not evict expired entries itself, the per-address map for failed auth grows without bound under many source addresses. It is also never swept when writes are unlimited. The attack surface here is unauthenticated, so a memory leak matters. RateLimiter internals are not in the diff, so this is unconfirmed. |
| P2 | Operator-allowed check skips /api-keys and only asserts 'not 403/401' with an empty body | ``if (op.path.startsWith('/api-keys')) continue;` and `assert.notEqual(response.statusCode, 403, `operator ${op.method} ${op.path}`);`` | The task says an operator is allowed on all documented operations. The test exempts a whole group without saying why, and a 400 or 404 passes as 'allowed'. This is reasonable if api-keys is admin-only by design, but the exemption is unexplained. |
| P2 | Cross-type coverage for entity refs is thin and the type lists are hardcoded | ``const other = Object.entries(real).find(([key]) => key !== type)![1];` and `const attachmentTypes = ['entry', 'invoice', 'payment', 'counterparty'] as const;`` | `find` always returns `account` (or `entry` when the type is `account`), so the 'id of another type' case is exercised against one or two other types only. The test lists are fixed by hand while `owners` also maps `account` for attachments. If the schema enums accept types the test omits, those types go unchecked. |
| P2 | rotate-secret OpenAPI operation documents only 200 and 404 | ``'200': jsonResponse('The id and the new secret', ref('RotatedWebhookSecret')), '404': errorResponse('No such webhook'),`` | The route also returns 400 for a malformed id and 403 for a viewer; both are in the task and neither is documented on the operation. The sibling operations in this diff follow the same pattern, so this may match local convention. |
| nit | Unused destructured variable and a stray assertion | ``const { secret: _secret, ...shown } = created;` and, in the 'limits nothing' test, `assert.deepEqual(loadConfig({}).rateLimit, { writesPerMinute: 120, failedAu` | The unused binding may trip lint. The `loadConfig` assertion sits in a test about the app with no option and checks nothing about the app. |

Acceptance points:

- met: F1: viewer refused 403 forbidden on every documented non-GET operation; no documented read refused; operator allowed (Permissions added: `app.patch('/categories/:id', { config: { permission: 'categories:write' } }`, the tags routes, `app.post('/notes', { config: { permission: 'notes:write' } }`, `/recurring-rules/run-due` with `recurring-rules:write`. Matching `'x-permission'` entries added to the OpenAPI docs. Test: 'refuses a viewer with 403 forbidden on every documented operation that is not a GET'. Hidden tests 22/22.)
- met: F1 safeguard: a route can never be open to every authenticated key by accident (`app.addHook('onRoute', assertRouteDeclared)` throws at registration. `authorize` now does `throw new ForbiddenError('This route declares no permission')`. Tests: 'refuses at startup a route that declares neither a permission nor public' and 'declares a permission or public on every route, and the permission kind matches the method'.)
- met: F2: secret shown once in single and batch create replies; absent from get, list, update, the Webhook schema and audit rows (`Webhook` no longer has `secret`; `WebhookWithSecret` is returned by `create` and `createMany`. `create` audits `after: shown` after `const { secret: _secret, ...shown } = created;`. OpenAPI `Webhook` schema drops `secret`. Migration `scrub_webhook_secrets_from_audit` cleans old audit rows. Test: 'carries no secret in get, list, update replies, the API document or the audit rows'.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }; new secret signs deliveries and ping, old one does not; viewer 403, unknown 404, malformed 400; audited without the secret; documented with its permission (`app.post('/webhooks/:id/rotate-secret', { config: { permission: 'webhooks:write' } }`; `rotateSecret` returns `{ id, secret }` and audits `webhook.secret_rotated` using `before: existing, after: this.get(id)`. `ping` now uses `this.signable(id)`. OpenAPI path has `'x-permission': 'webhooks:write'`. Test: 'rotates: answers { id, secret }, signs with the new secret only...' and 'refuses a viewer, 404s an unknown id, 400s a malformed id...'.)
- met: F3: attachment or note with a missing entity or an id of another type is refused 400 validation_error at path entityId, for every accepted type; a batch with one bad row writes nothing (`assertEntityExists(this.deps.repos, input.entityType, input.entityId)` runs inside `transaction(...)` in both services and throws `ValidationError(..., [{ path: 'entityId', ... }])`. Test: 'writes nothing when one row of a batch has a bad entity'.)
- met: F4: config reads RATE_LIMIT_WRITES_PER_MINUTE (default 120) and RATE_LIMIT_FAILED_AUTH_PER_MINUTE (default 20) as rateLimit.*; a non-integer value is rejected with an error naming the variable; 0 turns the limit off (`rateLimit: { writesPerMinute: 120, failedAuthPerMinute: 20 }`; `if (strict && !/^\d+$/.test(raw.trim())) throw new Error(`${name} must be a non-negative integer...`)`. Test: 'rejects a value that is not a non-negative integer, naming the variable'.)
- met: F4: buildApp option rateLimit; without it nothing is limited and no header is sent (`options.rateLimit && options.rateLimit.writesPerMinute > 0` gates `registerRateLimit`; `failedAuth` is created only with the option. Test: 'limits nothing and sends no limit header without the option'.)
- met: F4: 429 rate_limited with retry-after; writes carry ratelimit-limit/remaining; reads not counted; windows are one minute and reset; health and openapi never limited (Test 'bounds the writes of one key, counts no reads, resets after a minute, and never limits health or openapi' checks `ratelimit-limit` '3', `ratelimit-remaining` '2', `retry-after` '60', and the reset after `clock.advance(60_000)`.)
- met: F4: write budget belongs to the key record; forged lookalike keys never consume it; failed auths throttled per address and never affect a valid key from the same address (`return request.apiKey ? `key:${request.apiKey.id}` : null;` and the failed-auth bucket `ip:${request.ip}`, consulted only in the `catch` for `UnauthorizedError`. Tests: 'keeps the budget with the key record, not with the bytes presented' and 'throttles failed authentications per address and never touches a valid key from that address'.)
- met: Existing tests updated only where they asserted old behaviour; docs kept in step; tests added for the four findings (Test helpers and CLI/client tests now use real entity ids; webhook tests compare against the secret-less shape. README, CONVENTIONS.md, ERROR_CODES.md and PERMISSIONS.md are updated. Four new test files under test/security/. Regressions: 0.)

Questions a reviewer would ask:

- Migration version 103 is far from the neighbouring versions (webhooks is 14). Does it collide with, or sort correctly against, the later module migrations such as jobsMigration, and is it deliberate?
- Does `RateLimiter.take` evict expired buckets, or does the failed-auth limiter need its own sweep?
- Why is /api-keys exempt from the operator check in viewer-writes.test.ts: is it admin-only by existing design?
- The docs previously referred to test/integration/permissions.test.ts as listing routes that still had no permission. Is that file still accurate or did it need updating?
- Behind a proxy `request.ip` is the proxy's address, so one address would carry every client's failed auth. Is trustProxy configured elsewhere?

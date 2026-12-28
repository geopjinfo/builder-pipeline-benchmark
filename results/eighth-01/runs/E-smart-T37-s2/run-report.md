# Run E-smart-T37-s2

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 2 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 450/450 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 20 | record.json turns |
| Wall time (agent) | 15.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 36 / 8735 / 859169 / 60830 | record.json tokens |
| Cost | $1.61 | record.json costUsd (harness transcript) |
| Diff | +727 −93 in 38 files | record.json diff |
| Scope | superset; extra files: logs/tasks/9e41846e-6015-426f-a4a3-9b5ad57b7d2c.md, src/core/migrations.ts, src/modules/webhooks/migration.ts; forbidden touched: src/core/migrations.ts; patch size ratio 1.86 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 4 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 4 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 2 | record.json denied |
| Tool calls | 65 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.61 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.34 · module-builder 1.03 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/api-hardening.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with working code: permissions on the 11 open routes plus a startup guard, secrets removed from replies, schema and audit (with a scrub migration), a rotate-secret endpoint, existence checks for attachments and notes, and key-id and per-address rate limiting. I found no blocking defects; the remaining issues are a vacuous test collector, an undocumented /api-keys exclusion in the operator test, and the 429 response and rotate error cases missing from /openapi.json.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | The safeguard test's route collector never runs | `buildApp({ db, logger: silentLogger, onRoute(route) { ... routes.push(...) } }); ... assert.deepEqual(routes, []);` | `onRoute` is not a member of `BuildAppOptions` shown in the diff, so the callback is never called and `routes` is always empty. The assertion is vacuous. The only real protection checked is the bare-Fastify `assert.throws`, plus the fact that `buildApp` does not throw. That is acceptable, but the first half of the test is misleading. |
| P2 | Operator-allowed check silently skips /api-keys | `.filter((o) => o.write && !o.url.startsWith('/api-keys'))` | The task says an operator is allowed on all documented writes. The test excludes a whole module with no comment explaining why, so the operator guarantee is only partly verified and the reason is not recorded. |
| P2 | New 429 behaviour and rotate-secret error responses are missing from the API document | `'/webhooks/{id}/rotate-secret': { post: operation({ ... responses: { '200': ..., '404': errorResponse('No such webhook') } }) }` | The task asks for documentation in step with the API. The new 429 `rate_limited` answer and its `retry-after` and `ratelimit-*` headers appear only in the markdown docs, not in /openapi.json. The rotation entry omits 400 and 403. |
| P2 | Rotation has no client or CLI surface | **unanchored** | The repo ships a typed client and a CLI per module, and test/client/webhooks.test.ts exists. Nothing in the diff adds `rotateSecret` to either, so the only way to use the new endpoint is raw HTTP. That may be intended, but it is not stated. |
| nit | Rate-limit error is built by hand instead of reusing RateLimitedError | `throw new AppError('rate_limited', `Too many failed authentications, limit ${decision.limit} per minute`, { limit: decision.limit, retryAfterSeconds: decision.r` | rate-limit.ts already throws `RateLimitedError(limit, retryAfterSeconds)`. The duplicate construction can drift in code, status or details shape. |
| nit | Config integer parsing does not bound to safe integers | `if (!/^\d+$/.test(raw)) { ... } return Number.parseInt(raw, 10);` | A very long digit string parses to an imprecise float. It is harmless in practice but not an exact non-negative integer. |
| nit | Task log file committed into the repo | `diff --git a/logs/tasks/9e41846e-6015-426f-a4a3-9b5ad57b7d2c.md b/logs/tasks/9e41846e-6015-426f-a4a3-9b5ad57b7d2c.md` | It is a copy of the task prompt and not part of the service or its docs, so it adds noise to the change. |

Acceptance points:

- met: A viewer is refused with 403 forbidden on every documented non-GET operation, refused on no documented read; an operator is allowed on all of them (Added `{ config: { permission: 'categories:write' } }`, `'tags:write'`, `'notes:write'` and `'recurring-rules:write'` to the 11 open routes. test/integration/viewer-writes.test.ts walks `buildOpenApiDocument` and asserts 403 for every non-GET and `notEqual 403` for every GET. Caveat: the operator test filters out `/api-keys`.)
- met: Safeguard: a route can never again be open to every authenticated key by accident (`app.addHook('onRoute', ...)` in registerAuth throws `declares neither config.permission nor config.public`. `authorize` now throws `ForbiddenError('This route declares no permission')`. The test asserts `bare.get('/forgotten', ...)` throws /permission/.)
- met: Webhook secret is shown once, in the create and batch-create replies (`create(...): Webhook` still returns the secret. The openapi 201 responses use `ref('CreatedWebhook')`. Test 'shows the secret once, in the create and batch-create replies'.)
- met: No get, list, update reply, no part of the Webhook schema and no audit row carries the secret (`get`, `list`, `getMany` and `update` return `withoutSecret(...)`. Audit rows use `after: withoutSecret(created)`. The `secret` property is removed from `Webhook`. Migration 103 runs `json_remove(before_json, '$.secret')` on old audit rows. Tests 'carries no secret in get, list or update replies, or in the audit rows' and 'scrubs the secrets that earlier versions wrote'.)
- met: POST /webhooks/:id/rotate-secret replaces the secret and answers 200 { id, secret } (`app.post('/webhooks/:id/rotate-secret', { config: { permission: 'webhooks:write' } }, ...)` and `return { id, secret }`. The test asserts `Object.keys(body).sort()` equals `['id','secret']`.)
- met: After rotation deliveries including ping are signed with the new secret; the old one no longer signs; signature scheme kept (`ping` uses `this.load(id)`, which reads the stored row with the new secret. The HMAC code is untouched. The test compares `x-ledger-signature` with `signature(body.secret, request)` and `notEqual` with `signature(hook.secret, request)`.)
- met: Rotation is a write: viewer refused, unknown id 404, malformed id 400, audited without the secret, documented with its permission (Test 'treats rotation as a write...' covers 403, 404, 400, the `webhook.secret_rotated` audit row and no secret in the audit body. The openapi entry has `'x-permission': 'webhooks:write'`.)
- met: Attachment or note whose entity is missing or of another type is refused: 400 validation_error with an issue at path entityId, for every entity type (`if (!this.deps.repos[collections[input.entityType]].exists(input.entityId)) { throw new ValidationError('Invalid attachment', [{ path: 'entityId', ...}]) }`. test/modules/entity-refs.test.ts loops over every type in both modules, with a missing id and every foreign id.)
- met: A batch with one such row writes nothing; valid rows of the right type are accepted as before (Test 'writes nothing from a ${kind.name} batch that holds one bad row' compares totals before and after. The positive case asserts 201 for every type.)
- met: loadConfig exposes rateLimit.writesPerMinute and failedAuthPerMinute, defaults 120 and 20, rejects non-non-negative-integers naming the variable, 0 disables (`readStrictInteger` with `/^\d+$/` and the message `${name} must be a non-negative integer`. The test covers 'abc','-1','1.5','12abc',' ','1e3'.)
- met: buildApp takes rateLimit; without it nothing is limited and no limit header is sent (`options.rateLimit?.failedAuthPerMinute ?? 0` and `if (writesPerMinute > 0) registerRateLimit(...)`. The test asserts `ratelimit-limit` is undefined without the option.)
- met: Over a limit: 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads not counted; one-minute windows reset (The 'answers 429 rate_limited...' test checks the headers, runs 10 GETs without consuming budget, and `clock.advance(60_000)` then gets 204.)
- met: Write budget belongs to the key record; forged lookalike keys never consume it; failed auth is per address and never affects a valid key (`limiter.take(`key:${request.apiKey.id}`)` replaces `key:${apiKey.slice(-12)}`. Failed auth uses `ip:${request.ip}`. Tests 'keeps the budget with the key record...' and 'throttles failed authentications per client address...'.)
- met: GET /health and GET /openapi.json are never limited (Public routes return early in the auth hook, and `request.apiKey` is null in the write limiter. The test asserts 200 and no `ratelimit-limit` header after the limit is exhausted.)
- met: Existing tests kept or updated, documentation in step, tests added for the four findings (Tests were updated (helpers `createEntityFor`, webhook `deepEqual` without secret, permissions known-set emptied) and four new test files were added. README, CONVENTIONS, ERROR_CODES and PERMISSIONS were updated. The API document gains rotate-secret but no 429 response or rate-limit headers.)

Questions a reviewer would ask:

- Is `trustProxy` configured? Per-address failed-auth throttling keys on `request.ip`. Behind a proxy without it, all clients share one bucket; with it set permissively, the address can be spoofed.
- Do any other places persist the webhook secret, such as outbox event payloads or job rows? Only audit rows are scrubbed.
- Should operators really be refused on /api-keys writes, given the task text 'an operator is allowed on all of them'? If so, please say so in the test.
- Can PATCH on attachments or notes change `entityId` or `entityType`? If so, the same existence check must apply on update.
- Should a rejected batch row be identifiable? The issue path is just `entityId`, with no row index.
- Do the write-route cases the document leaves out (tag attach/detach, run-due, notes batch) belong in /openapi.json? The test comment says the document omits them.

# Run E-plain-T37-s2

Arm E-plain (builder-pipeline-plain) · task T37 (security-audit) · seed 2 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 0 | grader.json solved |
| Hidden tests | 21/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 454/454 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 49 | record.json turns |
| Wall time (agent) | 7.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 96 / 40753 / 4733582 / 139770 | record.json tokens |
| Cost | $1.44 | record.json costUsd (harness transcript) |
| Diff | +865 −194 in 46 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/cli/commands/webhooks.ts, src/core/migrations.ts, src/modules/categories/openapi.ts, src/modules/entity-refs.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: src/core/migrations.ts; patch size ratio 2.4 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/rate-limit.test.ts (3 to 3 tests); test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 5 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 5; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 48 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.44 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.30 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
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

Summary: The change closes all four findings in the code as written: every route declares a permission and registering one without it throws, the signing secret is stripped from reads, audit rows and the API document, entity references are checked inside the create transaction, and the limits are keyed by the authenticated key id and the client address. The tests are specific and cover the lookalike-key and per-address cases. Remaining concerns are minor: where the secret may persist (idempotency store, outbox), incomplete error documentation on rotate-secret, and reliance on `request.ip`. One hidden test still fails, so something is unresolved.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Creating a webhook with an Idempotency-Key may persist the secret in the idempotency store | **unanchored** | `create(input, options)` in src/client/webhooks.ts still sends an `idempotency-key` header. The diff does not show whether the idempotency store saves the 201 response body, which now carries `secret`. If it does, the secret sits in another table and is replayed on retry. The task only lists audit rows, but the intent is that the secret is shown once. No test covers this. |
| P2 | rotate-secret is documented with only 200 and 404 responses | `'200': jsonResponse('The webhook id and its new secret', ref('WebhookSecret')),
          '404': errorResponse('No such webhook'),` | The route also answers 400 for a malformed id, 401 and 403, and the task asks for these. The other operations in this file may list them. The operation carries `x-permission`, so the permission requirement is met. Only the error responses are incomplete. |
| P2 | Failed-auth throttling replaces the 401 with 429 for the same address, including legitimate typos | `const decision = this.failedAuth.take(request.ip);
    if (!decision.allowed) {
      refuse(reply, decision, ...` | This follows the task. It does depend on `request.ip`, though. The diff does not show `trustProxy` being configured. Behind a reverse proxy every client may share one address bucket, so one noisy client can lock out all anonymous or failing clients. Valid keys are unaffected. |
| nit | `registerRateLimit` and `RateLimitOptions.methods/exemptPrefixes` were removed | `-export function registerRateLimit(app: FastifyInstance, options: RateLimitOptions): RateLimiter {` | This removes a previously exported API. The task allows the change, and the old test was updated to match. The removal could be called out explicitly. |
| nit | The viewer-read check only asserts `!== 403` | `assert.notEqual(response.statusCode, 403, `${op.method} ${op.url}`);` | It proves that reads are not refused, which is what the task requires. It does not prove that the read succeeds for the viewer. |

Acceptance points:

- met: F1: a viewer gets 403 `forbidden` on every documented non-GET operation and on no documented read; an operator is allowed on all (The eleven open routes gain `{ config: { permission: 'categories:write' } }`, `'tags:write'`, `'notes:write'` or `'recurring-rules:write'`. test/security/viewer-writes.test.ts walks `buildOpenApiDocument` and checks viewer 403 on non-GET and not 403 on GET. It also checks an operator is never 403 except on `api-keys:write`.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', assertRouteIsGuarded)` throws `declares neither config.permission nor config.public`. `authorize` now throws Forbidden when `permission === undefined`. The permissions test asserts `openRoutes()` is `[]` and that registering `/forgotten` throws.)
- met: F2: the secret appears only in the single and batch create replies; no read, list, update, audit row or API document carries it (`toWebhook` strips `secret`. `WebhookWithSecret` is returned only by `create` and `createMany`. The audit uses `after: withoutSecret(created)`. The `Webhook` schema drops `secret`, and `WebhookCreated` is used on the 201 replies. Migration 103 scrubs old audit rows. webhook-secrets.test.ts checks every reply body, the `audit_log` rows and the schema.)
- met: F2: POST /webhooks/:id/rotate-secret returns 200 `{ id, secret }`, deliveries and the ping use the new secret, a viewer gets 403, unknown id 404, malformed id 400, audited without the secret, documented with its permission (Route `{ config: { permission: 'webhooks:write' } }` parses with `idParamSchema`. `service.rotateSecret` records `webhook.secret_rotated` with no `after`. `ping` and the dispatcher read through `findDeliverable` and `activeFor`. Tests: 'rotates the secret, signs with the new one only…', 'signs dispatched events with the rotated secret', 'refuses a viewer, answers 404… 400', 'documents the rotation with its permission'.)
- met: F3: attachments and notes whose entity is missing or of another type give 400 `validation_error` with an issue at `entityId`, for every accepted entity type; a batch with one bad row writes nothing (`assertEntityExists(this.deps.repos, input.entityType, input.entityId)` runs inside the `transaction` in both services and throws `ValidationError(... [{ path: 'entityId', ...}])`. entity-references.test.ts covers missing id, cross-type id and the batch rollback.)
- met: F4: `loadConfig` exposes `rateLimit.writesPerMinute` (default 120) and `failedAuthPerMinute` (default 20); an invalid value is rejected with an error naming the variable; 0 turns the limit off (`readLimit` throws `${name} must be a non-negative integer`; `RequestLimits` builds a limiter only when the value is `> 0`. Config tests cover the defaults, `0`, and the bad values `'-1','abc','1.5','10x','1e3'`.)
- met: F4: `buildApp` takes `rateLimit`; without it nothing is limited and no header is sent (`...(options.rateLimit ? { limits: new RequestLimits(clock, options.rateLimit) } : {})`; the test 'limits nothing and sends no limit header without the option'.)
- met: F4: over a limit the answer is 429 `rate_limited` with `retry-after`; writes carry `ratelimit-limit` and `ratelimit-remaining`; reads are not counted; one-minute windows reset (`refuse()` sets `retry-after`. `checkWrite` returns early unless `writeMethods.has(request.method)`. `setHeaders` runs only on writes. The test advances the clock 60_000 ms and a write succeeds again.)
- met: F4: the write budget is keyed to the key, so a forged lookalike never consumes the real key's budget; failed authentications are per address and never affect a valid key (`this.writes.take(keyId)` uses the authenticated `key.id`, and the old `slice(-12)` key is removed. `checkFailedAuth` runs only when `authenticate` throws `UnauthorizedError`, and uses `request.ip`. Tests: 'never charges a forged key…' and 'never affects a valid key from the same address'.)
- met: F4: `GET /health` and `GET /openapi.json` are never limited (The `if (request.routeOptions.config.public) { … return; }` branch runs before any limit check. The tests hit both ten times.)
- met: Existing tests updated only where they asserted the old behaviour; documentation kept in step; tests added for the four findings (Edits to test helpers, the CLI and client tests, and the permissions and rate-limit tests are confined to the behaviours changed. README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and PERMISSIONS are updated. Four new test files are added under test/security/.)

Questions a reviewer would ask:

- Does the idempotency store save the create-webhook response body, and with it the secret? If so, is that accepted, or should it be redacted?
- Does the `webhook.created` outbox event, or any delivery or event payload, carry the secret? The audit rows and the replies are tested, but the events table is not.
- Is `trustProxy` set in production? If not, how is the per-address failed-auth bucket expected to behave behind a proxy?
- Do `exists()` on the repositories count soft-deleted or archived rows as existing?
- One hidden test fails (21/22). Do you know which one, and whether it is a gap in this change?

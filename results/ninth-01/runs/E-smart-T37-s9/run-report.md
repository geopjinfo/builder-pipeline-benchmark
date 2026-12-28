# Run E-smart-T37-s9

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 9 · manifest 25212c4fc0d984b3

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
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 21 | record.json turns |
| Wall time (agent) | 13.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 38 / 7865 / 842515 / 51719 | record.json tokens |
| Cost | $1.47 | record.json costUsd (harness transcript) |
| Diff | +693 −149 in 41 files | record.json diff |
| Scope | superset; extra files: logs/tasks/c36359f9-06bd-4a10-8bb6-458a2d5276ad.md, src/modules/categories/openapi.ts, src/modules/entity-ref.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/modules/webhooks/migration.ts; forbidden touched: none; patch size ratio 1.91 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 63 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.47 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.32 · module-builder 0.99 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings with narrow, well-commented edits: per-route permissions plus a startup guard, a secret-free public Webhook type with a rotate endpoint and an audit scrub, a shared entity-existence check inside the create transactions, and per-key-id and per-address limiters. The remaining issues are minor: one test that cannot fail, writes refused for permission not being counted against the budget, and some open questions on migration versioning, proxy addresses and other secret sinks.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | The route-declaration test is vacuous | `buildApp({
        db,
        logger: silentLogger,
        onRoute(route) {
          const config = (route.config ?? {}) as ...
          ...undeclared.push(` | `BuildAppOptions` in this diff has no `onRoute` member, so `buildApp` never calls the callback. `undeclared` stays empty and `assert.deepEqual(undeclared, [])` passes whatever the routes are. The startup-throw test and the document walk still cover the safeguard, but this test claims coverage it does not give. |
| P2 | Writes refused by permission never reach the write budget | `authorize(key, request.routeOptions.config.permission);
    }
    options.apiKeys.touch(key.id);
    request.apiKey = key;` | `authorize` throws before `request.apiKey` is set, and the limiter returns when `keyFor` finds no key. A viewer key hammering writes is therefore never counted, although the task bounds 'the writes ... of one API key'. It is probably acceptable because nothing is mutated, but the task does not say so and no test covers it. |
| nit | Misplaced and stale comments, misaligned x-permission | `/** OpenAPI fragment of the webhooks module. Generated from the field list; keep in step with schema.ts. */
/** The Webhook schema as every read shows it, witho` | Two consecutive doc comments, and the first now describes a file that is no longer generated. The new `'x-permission'` lines in the categories, notes and tags openapi files are indented one level less than their siblings. The `RateLimiter` header comment now says 'per authenticated API key id' although the same class also keys failed auth by address. |
| nit | Redundant type export | `export type { Webhook, WebhookRecord, WebhookRecord as WebhookWithSecret, WebhookFilter } from './repository.js';` | The same type is exported under two names here and again in modules/index.ts. One alias would do. |

Acceptance points:

- met: F1: a viewer is refused with 403 forbidden on every documented write (Added `{ config: { permission: 'categories:write' } }` to PATCH/DELETE /categories/:id; `tags:write` on all tag writes including attach and detach; `notes:write` on /notes and /notes/batch; `recurring-rules:write` on run-due. test/integration/route-permissions.test.ts walks the OpenAPI document and asserts `assert.equal(viewer.statusCode, 403, ...)` for every non-GET.)
- met: F1: a viewer is refused on no documented read (`assert.notEqual(viewer.statusCode, 403, `viewer read refused: ${label}`)` for every GET in the document.)
- met: F1: an operator is allowed on all documented operations (The test asserts `notEqual(operatorResponse.statusCode, 403)`, but skips operations whose x-permission is `api-keys:write`: `if (!keyManagement) {`. I cannot tell from the diff whether the spec means to exclude those.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', ...)` throws `declares neither config.permission nor config.public`. `authorize` now throws `ForbiddenError('This route declares no permission')`. Test 'refuses to start when a route registers without a permission or public flag'.)
- met: F2: the secret appears only in the single and batch create replies (`create`/`createMany` return `WebhookRecord`. `get`, `list`, `getMany` and `update` go through `toPublicWebhook`. Test 'shows the secret in the single and the batch create reply only'.)
- met: F2: no secret in the API document or in audit rows (The `Webhook` schema has no `secret` and the `WebhookWithSecret` schema is separate. Audit uses `after: toPublicWebhook(created)`. Migration 103 runs `json_remove(before_json, '$.secret')` over old rows. Both are tested.)
- met: F2: POST /webhooks/:id/rotate-secret returns 200 { id, secret }, the new secret signs (ping included) and the old one does not (`rotateSecret` in the service and repository. `ping` uses `this.record(id)` and so signs with the stored secret. The test compares `x-ledger-signature` against `sign(body.secret)` and `notEqual` against `sign(hook.secret)`.)
- met: F2: rotation is refused for a viewer, 404 for an unknown id, 400 for a malformed id, audited without the secret, documented with its permission (Route uses `permission: 'webhooks:write'` and `parseWith(idParamSchema ...)`. Audit action 'webhook.secret_rotated' stores public before/after. The OpenAPI entry has 'x-permission': 'webhooks:write'. Test 'refuses a viewer, answers 404 ... and is documented'.)
- met: F2: signature scheme unchanged (`deliver` still takes the hook and signs as before. Only its parameter type changed to `WebhookRecord`.)
- met: F3: an attachment or note whose entity is missing or of another type is refused with 400 validation_error and an issue at entityId, for every entity type each accepts (`assertEntityExists` throws `ValidationError('Invalid entity reference', [{ path: 'entityId', ...}])`. It is called inside the create transaction of both services. test/modules/entity-references.test.ts loops over 4 types for attachments and 4 for notes with both a missing id and a wrong-type id.)
- met: F3: a batch with one bad row writes nothing; valid references still accepted (The batch tests assert `list.json().pagination.total === 0` after the bad batch. The valid case asserts 201 for each type.)
- met: F4: loadConfig exposes rateLimit.writesPerMinute and failedAuthPerMinute with defaults 120/20, rejects invalid values naming the variable, 0 disables (`readLimit` throws `${name} must be a non-negative integer`. Config tests cover defaults, '0', and bad values '-1','abc','1.5','10x','1e3'.)
- met: F4: buildApp takes rateLimit; without it nothing is limited and no header is sent (The `...(options.rateLimit ? {failedAuth: ...} : {})` spread and `if (options.rateLimit && options.rateLimit.writesPerMinute > 0)`. server.ts passes `rateLimit: config.rateLimit`. There is no explicit test that the headers are absent without the option.)
- met: F4: 429 rate_limited with retry-after; writes carry ratelimit-limit/remaining; reads not counted; windows reset (The test 'bounds the writes of one key, never counts reads, and resets after a minute' covers all four.)
- met: F4: a write budget belongs to the key, not the presented bytes; failed auths are throttled per address and never affect a valid key (`keyFor` returns `key:${request.apiKey.id}`. The failed-auth limiter keys on `ip:${request.ip}` only on `UnauthorizedError`. Tests 'keeps a forged key that ends like the real key out...' and 'throttles failed authentications per client address...'.)
- met: F4: GET /health and GET /openapi.json are never limited (Public routes return before the failed-auth path. The rate limiter skips requests with no `request.apiKey`. Test 'never limits /health and /openapi.json'.)

Questions a reviewer would ask:

- Is `request.ip` meaningful in production? If the service runs behind a proxy without `trustProxy`, every client shares one failed-auth bucket and honest typos will start answering 429. Is that intended?
- Migration version 103: is it unique, and does the runner apply by version set or by array order? It sits in `moduleMigrations` after version 14 but before lower-numbered ones.
- The operator check skips `api-keys:write` operations. The task says an operator is allowed on all documented operations; is key management meant to be admin-only?
- Can the webhook secret reach any other sink, such as the event outbox payloads behind /events or the logs? Only the audit rows are shown being scrubbed.
- docs/PERMISSIONS.md used to say `test/integration/permissions.test.ts` lists routes that still lack a permission. Does that test still pass, and does it still assert the old list?

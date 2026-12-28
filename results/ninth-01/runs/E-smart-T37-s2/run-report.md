# Run E-smart-T37-s2

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 2 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 444/444 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 18 | record.json turns |
| Wall time (agent) | 15.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 32 / 6969 / 663147 / 43839 | record.json tokens |
| Cost | $1.45 | record.json costUsd (harness transcript) |
| Diff | +704 −74 in 44 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, logs/tasks/ce3e1520-7903-45ae-9242-be423efab2c3.md, src/core/migrations.ts, src/modules/categories/openapi.ts, src/modules/entity-reference.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/shared/errors.ts; forbidden touched: src/core/migrations.ts; patch size ratio 1.76 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 7 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 62 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.45 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.25 · module-builder 1.06 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/security-review.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with a request-time route-permission guard, secret-free webhook views plus an audit scrub migration and a rotate endpoint, a shared entity-existence check, and a rate limiter keyed on the resolved key record and the client address. The tests cover the failure modes (forged key, viewer sweep, atomic batch, old audit rows); the remaining issues are minor: a wall-clock `ratelimit-reset`, a stricter parser for all integer env variables, and a probe fallback that appears to be dead.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Integer parsing of every env variable was tightened, not just the two new ones | `const parsed = /^\d+$/.test(raw.trim()) ? Number.parseInt(raw, 10) : Number.NaN;` | readInteger is shared with JOB_POLL_INTERVAL_MS and JOB_CONCURRENCY. Values such as `5ms` or `10abc` used to parse as 5 and 10 and now make startup throw. The stricter rule is correct for the new variables, but the task said to keep everything else as it is. It is an undeclared behaviour change for existing settings. |
| P2 | ratelimit-reset is computed from the wall clock while the windows use the injected clock | `reply.header('ratelimit-reset', String(Math.ceil((decision.resetAt - Date.now()) / 1000)));` | setHeaders is now reached through ApiRateLimits, whose RateLimiter takes the injected Clock. Under a manual clock the header is nonsense, a large negative number in the tests. With the real clock in production it is correct. The header is not asserted by any test, so the inconsistency is unnoticed. |
| P2 | The probe's fallback for undocumented routes appears to be dead | `const app = buildApp({
    db,
    logger: silentLogger,
    onRoute(route) {` | The BuildAppOptions hunk in the diff shows no `onRoute` option, and buildApp's body is not changed to use one. The second half of `probes()` (non-GET routes the document does not describe) may never run. `void app; db.close();` suggests it was never exercised. The safeguard test still covers registration, so coverage is not lost for the findings, but the comment claims more than the code does. |
| nit | The legacy registerRateLimit shares a helper whose meaning changed | `return request.apiKey ? `key:${request.apiKey.id}` : `ip:${request.ip}`;` | registerRateLimit is still exported and uses keyFor. If it were run as a hook before authentication, `request.apiKey` is null and the budget silently becomes per-address. Delete the old plugin if it is unused, or document the ordering. |
| nit | Mis-indented `x-permission` lines | `        tags: ['categories'],
      'x-permission': 'categories:write',` | The inserted lines are indented two spaces less than their neighbours in categories, tags and notes openapi.ts. The same pattern already exists in the webhooks file, so a formatter run would fix it. |
| nit | WebhookCreated is declared as an empty shell and filled in later | `required: [],
      properties: {},` | The placeholder is overwritten below by `docs.schemas.WebhookCreated = {...}`. Deriving it from `Webhook` avoids drift, but the empty placeholder confuses readers. Build the derived object in one place. |
| nit | The rotate-secret operation documents no 400 response | `'404': errorResponse('No such webhook'),` | The route answers 400 for a malformed id and the test asserts it, but the operation lists only 200 and 404. |
| nit | The cross-type check covers only one other type per entity type | `const otherType = Object.keys(ids).find((type) => type !== entityType && !types.includes(type)) ?? (entityType === 'entry' ? 'account' : 'entry');` | Each type is tested against a single wrong type (`account` for attachments, `payment` for notes). The implementation uses a per-type lookup, so the risk is low, but a full matrix is cheap. |
| nit | The task-prompt log file is committed with the change | `logs/tasks/ce3e1520-7903-45ae-9242-be423efab2c3.md` | It is a verbatim copy of the task prompt and adds no code or decision. It is unrelated to the API. |

Acceptance points:

- met: F1: a viewer gets 403 `forbidden` on every documented non-GET operation (Permissions added: `app.patch('/categories/:id', { config: { permission: 'categories:write' } }`, `app.post('/notes', { config: { permission: 'notes:write' } }`, the `/tags` routes (create, batch, patch, delete, attach, detach) with `tags:write`, and `app.post('/recurring-rules/run-due', { config: { permission: 'recurring-rules:write' } }`. test/security/route-permissions.test.ts sweeps every operation in the API document with a viewer key and expects 403 `forbidden` on each non-GET.)
- met: F1: a viewer is refused on no documented read (The same sweep asserts `assert.notEqual(response.statusCode, 403, `viewer GET ${probe.url}`)` for every GET.)
- met: F1: an operator is allowed on all writes (The operator sweep asserts `notEqual(..., 403)` on every probe, but skips `if (probe.permission === 'api-keys:write') continue;`. That one permission is not covered by the sweep; see questions.)
- met: F1: a safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', ...)` in registerAuth throws `Route ... declares no config.permission and is not config.public`. Test: `assert.throws(() => app.post('/oops', async () => ({})), /permission/)`. The OpenAPI test also requires `x-permission` on every non-public operation.)
- met: F2: the secret appears only in the create and batch-create replies (GET, list and PATCH routes return `toWebhookView(...)`. `update()` returns `toWebhookView(updated)`. `create()` still returns `created`. Test 'shows the secret once...' checks single and batch create, then GET, list and PATCH have no `secret` key.)
- met: F2: no part of the API document and no audit row carries the secret (`"secret"` is removed from `Webhook.required` and `properties`. `WebhookCreated` carries it. Audit calls now pass `toWebhookView(created)`. Migration 103 runs `json_remove(before_json, '$.secret')` on existing webhook audit rows. Tests: 'keeps the secret out of the API document and out of every audit row' and 'scrubs secrets that older audit rows already carry'.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }, new secret signs deliveries and the ping, old one no longer signs (`return { id, secret };` in `rotateSecret`. Test 'rotates the secret' asserts keys are exactly `['id','secret']`, the ping signature equals `sign(body.secret)`, and it differs from `sign(hook.secret)`.)
- met: F2: rotation is a write: viewer 403, unknown id 404, malformed id 400, audited without the secret, documented with its permission (Route config `permission: 'webhooks:write'`. Tests assert 403, 404 and 400. Audit action `webhook.secret_rotated` is recorded with views. `docs.paths['/webhooks/{id}/rotate-secret']` carries `'x-permission': 'webhooks:write'`.)
- met: F3: a missing entity, or one of another type, is refused with 400 `validation_error` and an issue at path `entityId`, for every accepted entity type (`throw new ValidationError(..., [{ path: 'entityId', message: ... }])` in `assertEntityExists`, called from AttachmentService.create and NoteService.create. The `exists` record is typed over the five entity types. test/security/entity-references.test.ts covers missing ids and a cross-type id for each type of attachments and notes.)
- met: F3: a batch with one bad row writes nothing; existing entities of the right type are still accepted (Test 'writes nothing from a ${path} batch with one bad row' asserts `pagination.total === 0` after the refusal, then a good batch returns 201. The createMany change is not in the diff, so the batch path presumably goes through `create` inside a transaction.)
- met: F4: loadConfig exposes `rateLimit.writesPerMinute` and `failedAuthPerMinute` with defaults 120 and 20; a bad value is rejected with an error naming the variable; 0 turns the limit off (`rateLimit: { writesPerMinute: readInteger(env, 'RATE_LIMIT_WRITES_PER_MINUTE', ...), ... }`. Config tests cover the defaults, '0', and the rejected values '-1', '1.5', 'abc', '12abc'. The error text names the variable. In ApiRateLimits, `limits.writesPerMinute > 0 ? new RateLimiter(...) : undefined` turns a limit off.)
- met: F4: buildApp takes `rateLimit`; without it nothing is limited and no limit header is sent (`...(options.rateLimit ? { limits: new ApiRateLimits(clock, options.rateLimit) } : {})`. The test does 30 writes with no option and asserts `ratelimit-limit` is `undefined`.)
- met: F4: over a limit the answer is 429 `rate_limited` with `retry-after`; writes carry `ratelimit-limit` and `ratelimit-remaining`; reads are not counted; windows reset (`reply.header('retry-after', ...); throw new RateLimitedError(...)`. Tests assert `ratelimit-limit '2'`, `ratelimit-remaining '1'`, five GETs that do not consume budget, a 429 with `retry-after` '60', and `clock.advance(60_000)` followed by 201.)
- met: F4: the write budget belongs to the key record; a forged key resembling a real one never consumes it (`countWrite(request, reply, key.id)` runs only after `authenticate` succeeds. The test sends five requests with `lk_forged${issued.slice(-12)}` (401) and the real key still gets two 201s.)
- met: F4: failed authentications are throttled per client address (no key, unknown key, revoked key) and never affect a valid key from the same address (`options.limits?.countFailedAuth(request, reply)` runs only on `UnauthorizedError`, keyed `ip:${request.ip}`. The test covers `{}`, an unknown key and a revoked key, then a 429. A valid key from the same address still gets 200 and 201, and `remoteAddress: '10.9.9.9'` gets 401.)
- met: F4: `GET /health` and `GET /openapi.json` are never limited (Public routes return early in onRequest (`if (request.routeOptions.config.public) {... return;}`) before either limiter is consulted. The test calls both five times after the write budget is exhausted.)
- met: Existing tests updated only where they asserted the old behaviour; docs kept in step; tests added for the four findings (The webhook get tests compare against the created row minus the secret. The attachment and note helpers now create real entities. README, CONVENTIONS, PERMISSIONS, ERROR_CODES and ARCHITECTURE are updated. Four new test files were added under test/security/.)

Questions a reviewer would ask:

- Does WebhookService.createMany audit through `create()`? Only `create` is changed in the diff, and a separate audit call in createMany would still write the secret.
- Create replies may be stored by the idempotency store and replayed. Does the stored response body hold the signing secret at rest? If so, a replay shows it again and migration 103 does not scrub it. Was that considered?
- The operator sweep skips `api-keys:write`. Is that permission admin-only by design? The task says an operator is allowed on every write.
- Failed-auth throttling keys on `request.ip`. Is trustProxy configured for production? Behind a proxy all clients may share one address and lock each other out after 20 failures a minute.
- Should `WebhooksClient` and the CLI get a rotate-secret method, as the other webhook operations have?
- Should a viewer's refused (403) writes count against any budget? At present they are not counted, because `countWrite` runs after `authorize`.

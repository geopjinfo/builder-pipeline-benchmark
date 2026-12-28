# Run E-smart-T37-s7

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 7 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 459/459 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 18 | record.json turns |
| Wall time (agent) | 16.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 32 / 8067 / 698600 / 50088 | record.json tokens |
| Cost | $1.71 | record.json costUsd (harness transcript) |
| Diff | +870 −108 in 44 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, logs/tasks/9fae982d-2fad-43dd-8ab5-5445c68c5eac.md, src/modules/categories/openapi.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: none; patch size ratio 2.22 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 3 tests); test/cli/notes.test.ts (2 to 3 tests); test/client/attachments.test.ts (4 to 5 tests); test/client/notes.test.ts (4 to 5 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 4 tests); test/modules/attachments.test.ts (13 to 14 tests); test/modules/notes.test.ts (12 to 13 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 8 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 64 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.71 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.27 · module-builder 1.23 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/security-hardening.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings: it adds permission config on the open routes plus a startup guard, removes the secret from reads, the API document and audit rows and adds rotation with a scrub migration, validates entity existence by type inside the write transaction, and adds per-key write and per-address failed-auth limits with strict config parsing. The remaining problems are minor: the API document no longer describes the secret field that create and rotate replies return, the idempotency path for webhook create is unchecked, and one test helper silently swaps a placeholder id.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Idempotent webhook create may persist and replay the signing secret | ``create(input: CreateWebhookInput, options: CreateWebhookOptions = {}): Promise<WebhookWithSecret> { ... headers['idempotency-key'] = options.idempotencyKey;`` | Webhook create accepts an Idempotency-Key. If the idempotency store saves the response body, the plaintext secret is written to another table and re-shown on every replay, which weakens 'shown once'. The diff neither checks nor tests this. It may be harmless if replays are restricted, but the change gives no evidence either way. |
| P2 | API document no longer describes the secret field it still returns | ``'201': jsonResponse('The created webhook. The reply also carries its signing secret, shown only here; ...', ref('Webhook'))` and `{ type: 'object', required: [` | The create and batch replies and the rotate reply do carry `secret`, but the schemas are `Webhook` (no secret) and an object with only `id`. Generated clients and contract tests cannot see the field and the document is inaccurate. A `WebhookWithSecret` schema would fix this while keeping `Webhook` clean, and the test already checks only the `Webhook` schema and paths for `"secret"`. |
| P2 | Test helper silently rewrites a placeholder entity id | ``if (payload['entityId'] !== placeholderEntityId) { return payload; } return { ...payload, entityId: await createEntityFor(ctx, String(payload['entityType'])) }` | `createAttachment` and `createNote` replace the sample's well-known id with a freshly created row without telling the caller. A test that passes that id on purpose, to prove a rejection, would get a valid entity instead and pass or fail for the wrong reason. The magic value and the hidden side effect make the helpers misleading. |
| nit | Migration test assumes the scrub migration is last and filters it by name | ``const last = migrations.length - 1; runMigrations(db, migrations.slice(0, last).filter((m) => !m.name.includes('scrub')));`` | The test breaks if another migration is appended after the scrub, and the name filter is an indirect way to skip it. |
| nit | Unused export and committed task log | ``export const routePermissionGuard = registerRoutePermissionGuard;` and the new file `logs/tasks/9fae982d-2fad-43dd-8ab5-5445c68c5eac.md`` | The helper alias is not used in the diff. The task-prompt log (with a skill instruction and `Human: none`) is process residue in a service repo. |

Acceptance points:

- met: F1: viewer gets 403 forbidden on every documented non-GET operation, is refused on no documented read, and operator is allowed on all (Added `{ config: { permission: 'tags:write' } }` etc. on categories PATCH/DELETE, tags (all writes), notes POST and batch, and `/recurring-rules/run-due`. Matching `'x-permission'` entries added in the categories, tags and notes openapi files. Test 'refuses a viewer on every documented non-GET operation...' in test/security/permissions-sweep.test.ts walks the generated API document.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`registerRoutePermissionGuard` throws on `if (!config.public && !config.permission)`. It is called in `buildApp` before any route registers. Test 'safeguard: registering a route with neither permission nor public fails at registration'.)
- met: F2: secret shown only in single and batch create replies; absent from get, list, update, API document and audit rows (`secret` removed from `Webhook` and `toWebhook`, and from the `Webhook` schema in openapi.ts. `create` audits `audited` (secret stripped). `scrubAuditMigration` runs `json_remove(after_json, '$.secret')`. Tests in webhook-secrets.test.ts cover replies, the document, audit rows and the scrub migration.)
- met: F2: POST /webhooks/:id/rotate-secret replaces the secret, answers 200 {id, secret}, and later deliveries (ping included) use the new secret only (`app.post('/webhooks/:id/rotate-secret', { config: { permission: 'webhooks:write' } }...)`. `ping` now uses `findWithSecret`, and `activeFor` returns `WebhookWithSecret`. Test 'rotates the secret...' checks the signatures of ping and dispatch deliveries.)
- met: F2: rotation is a write (viewer 403, unknown id 404, malformed id 400), audited without the secret, documented with its permission (Test 'treats rotation as a write...'. The audit action `webhook.secret_rotated` records before/after as `Webhook` (no secret). openapi has `'x-permission': 'webhooks:write'`.)
- met: F3: attachment or note whose entity is missing or of another type gets 400 validation_error with an issue at path entityId, for every entity type; a batch with one bad row writes nothing; valid ones still accepted (`assertEntityExists` is called inside `transaction` in both services and throws `ValidationError('Invalid attachment', [{ path: 'entityId', ... }])`. The per-type matrix in test/security/entity-existence.test.ts covers unknown ids, ids of every other type, and the batch rollback.)
- met: F4: loadConfig exposes rateLimit.writesPerMinute (default 120) and failedAuthPerMinute (default 20); a non-non-negative-integer is rejected with an error naming the variable; 0 turns the limit off (`readStrictInteger` uses `/^\d+$/` and throws `${name} must be a non-negative integer`. `buildApp` only creates a limiter when the number is > 0. Config tests cover 'abc', '-1', '1.5', '12x', '1e3' and ' '.)
- met: F4: buildApp rateLimit option; with no option nothing is limited and no limit header is sent (`options.rateLimit?.writesPerMinute ?? 0`. Test 'limits nothing and sends no limit header when buildApp gets no rateLimit option'.)
- met: F4: 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads never counted; one-minute windows that reset (The `setHeaders` call precedes `throw new RateLimitedError(...)` and `retry-after` is set. Tests 'bounds the writes of one key, counts no reads, and resets with the window' and 'counts PATCH, PUT and DELETE as writes'.)
- met: F4: write budget keyed to the resolved key, not the presented bytes; failed auth throttled per client address and never touches a valid key; /health and /openapi.json never limited (`return request.apiKey ? `key:${request.apiKey.id}` : undefined;`. `failedAuthLimiter.take(request.ip)` is reached only in the `catch` for `UnauthorizedError`. Tests 'keys the write budget by the resolved key...' and 'throttles failed authentication per client address...'.)
- met: Existing tests kept or updated only where they asserted the old behaviour; docs in step; tests added for all four findings (permissions.test.ts `known` set emptied; webhook get tests now strip the secret. Updates to README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and PERMISSIONS. New files under test/security/.)

Questions a reviewer would ask:

- Does the idempotency store save webhook create responses? If so, is the plaintext secret kept at rest and replayed, and is that intended?
- Do the domain events or outbox payloads for webhook create, update or rotate ever contain the webhook row, and so the secret? Only audit rows are tested.
- Should a viewer's repeated 403s, or a key hammering a route it may not call, count toward any budget? The write limiter runs after authorize, so refused writes are free.
- Does `exists()` on each repository ignore soft-deleted or archived rows, so a deleted entry cannot be targeted?
- Is `request.ip` the real client address in production? With a reverse proxy and no trustProxy setting, every client would share one failed-auth bucket.

# Run E-smart-T37-s6

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 6 · manifest 25212c4fc0d984b3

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
| Turns | 19 | record.json turns |
| Wall time (agent) | 16.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 34 / 8011 / 714333 / 44638 | record.json tokens |
| Cost | $1.62 | record.json costUsd (harness transcript) |
| Diff | +735 −80 in 41 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, logs/tasks/b7b480e2-b7d1-468e-a6d8-da872497cd8d.md, src/core/migrations.ts, src/modules/categories/openapi.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/modules/webhooks/migration.ts; forbidden touched: src/core/migrations.ts; patch size ratio 1.85 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 3 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 60 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.62 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.26 · module-builder 1.17 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/security-findings.md | grader.json scope.artefactFiles |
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

Summary: All four findings are closed in the diff and covered by dedicated tests: every previously open write route now declares a `:write` permission, the secret is out of reads, audit rows and the API document, entity existence is checked inside the transaction, and both limiters key on the resolved key id or client address. The remaining concerns are minor: the permission safeguard is only a CI test, deliveries fall back to an empty signing key, and there is unverified exposure through the idempotency cache and the proxy-address setup.

Audit trail: 2 · spec drift: {"present":true,"matchesCode":true,"note":"The change carries the task prompt as a log file and updates README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and PERMISSIONS. These match the code: the limiter is registered after `registerAuth` and keyed by resolved key id, failed auths are counted per address in the auth plugin, `rate_limited` covers both limits, and the sweep test is named as the safeguard. The only loose end is the removed reference to `test/integration/permissions.test.ts`."}

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Delivery signs with an empty secret if the webhook row is gone | `'x-ledger-signature': signPayload(this.deps.repos.webhooks.secretOf(hook.id) ?? '', timestamp, body),` | If `secretOf` returns undefined (webhook deleted between selection and send) the delivery is signed with HMAC key ''. A receiver checking signatures could be fooled by anyone, since the key is public. Skipping the delivery or failing it would be safer than a guessable-key fallback. |
| P2 | The permission safeguard exists only as a test | `test/security/permissions-sweep.test.ts: 'has a permission on every registered route, and the document agrees with the route config'` | The task asks that a route can never again be open to every authenticated key by accident. `authorize(key, undefined)` still silently accepts any key at runtime, so a route added without config is open until CI runs. A startup check (fail `buildApp` on a non-public route without a permission) would enforce the requirement. A test is defensible, but it is a weaker guarantee. |
| P2 | Audit scrub covers only audit_log; other stores that may hold the secret are not checked | `UPDATE audit_log SET before_json = json_remove(before_json, '$.secret'), after_json = json_remove(after_json, '$.secret') WHERE entity_type = 'webhook';` | The migration handles top-level `$.secret` in audit rows only. If the secret also reached the event outbox, the idempotency store (cached create replies) or delivery logs, nothing in the diff shows these were checked. |
| nit | Rate-limit refusal built with a bare AppError instead of the existing RateLimitedError | `throw new AppError('rate_limited', `Rate limit of ${decision.limit} failed authentications per minute exceeded`, { limit: decision.limit, retryAfterSeconds: dec` | `RateLimitedError` already encodes this code and details shape in `src/shared/errors.ts`, and the write limiter uses it. Two construction paths for the same error can drift. |
| nit | Core-numbered migration lives in the webhooks module and is wired by hand | `import { scrubAuditSecretsMigration } from '../modules/webhooks/migration.js'; ... auditMigration, eventsMigration, idempotencyMigration, scrubAuditSecretsMigra` | Version 103 is in the core range (100+), but the migration sits in a module file and is imported separately from `moduleMigrations`. This breaks the layout convention that module files carry module-range versions. |
| nit | Task prompt copy committed as a log file | `logs/tasks/b7b480e2-b7d1-468e-a6d8-da872497cd8d.md (new file, begins 'Use the build-module-pipeline skill installed in this repository for this task.')` | It is a process artifact, not part of the service, and adds noise to the change. |

Acceptance points:

- met: A viewer gets 403 `forbidden` on every documented non-GET operation and on no documented GET; an operator is allowed on all of them (Added `{ config: { permission: 'categories:write' } }`, `'tags:write'`, `'notes:write'` and `'recurring-rules:write'` on the previously open routes (e.g. `app.post('/recurring-rules/run-due', { config: { permission: 'recurring-rules:write' } }, ...)`). Added matching `'x-permission'` lines in the categories, notes and tags openapi files. The test 'refuses a viewer with 403 forbidden on every non-GET operation and on no GET...' loops over every documented operation. Its operator check is `operator.statusCode === 403, !grants('operator', operation.permission)`, so it tolerates operator refusals wherever the role table says so (presumably key management) rather than asserting 'allowed on all'.)
- met: Safeguard: a route can never again be open to every authenticated key by accident (`test/security/permissions-sweep.test.ts` ('has a permission on every registered route, and the document agrees with the route config'). It fails CI for a route with no permission or a non-GET without `:write`. There is no runtime guard in `buildApp`.)
- met: The secret is shown once, in the reply of single and batch create (`create(...): CreatedWebhook`, `createMany(...): CreatedWebhook[]`. Test 'shows the secret in the single and batch create replies and nowhere after' asserts `/^[0-9a-f]{32}$/` on both.)
- met: No read, list or update reply, no part of the API document and no audit row carries the secret (Reads select `publicColumns`; `toWebhook` no longer maps `secret`; the `secret` property is removed from the `Webhook` schema; the audit call is `after: visible` with the secret destructured out. Migration 103 scrubs old rows: `json_remove(before_json, '$.secret')`. The test checks GET, list, PATCH, `/audit/webhook/:id`, `/audit`, `/openapi.json` and the raw `audit_log` table.)
- met: `POST /webhooks/:id/rotate-secret`: replaces the secret, 200 `{ id, secret }`, new secret signs deliveries and ping, old one no longer signs (`rotateSecret` in repository and service; test asserts `Object.keys(body).sort()` equals `['id','secret']` and checks the signature before and after rotation.)
- met: Rotation: viewer refused, unknown id 404, malformed id 400, audited without the secret, documented with its permission (Test 'refuses rotation to a viewer, 404 for an unknown id, 400 for a malformed id, 401 without a key'. Action `'webhook.secret_rotated'` is audited with secret-free before/after. openapi entry has `'x-permission': 'webhooks:write'`, and a test covers it.)
- met: Signature scheme kept as is (Only the secret source changed: `signPayload(this.deps.repos.webhooks.secretOf(hook.id) ?? '', timestamp, body)`. The test recomputes `sha256=` HMAC of `${timestamp}.${body}`.)
- met: Attachments and notes reject a missing entity or one of another type: 400 `validation_error` with an issue at `entityId`, for every entity type; a batch with one bad row writes nothing (`assertEntityExists` in both services throws `ValidationError(..., [{ path: 'entityId', ... }])`. `test/security/entity-existence.test.ts` iterates `attachmentEntityTypes` and `noteEntityTypes` over missing ids and every other type's id, and checks batch rollback via `pagination.total === 0`.)
- met: Config: `rateLimit.writesPerMinute` (default 120) and `failedAuthPerMinute` (default 20) from the environment; a non-non-negative-integer value is rejected with an error naming the variable; 0 turns the limit off (`readStrictInteger` throws `${name} must be a non-negative integer`. Tests cover 'abc', '-1', '1.5', '10x', ' ' and the 0 case.)
- met: `buildApp({ rateLimit })`; without the option nothing is limited and no limit header is sent (`options.rateLimit?.writesPerMinute ?? 0` gates both limiters. Test asserts `ratelimit-limit` is undefined for 30 writes.)
- met: 429 `rate_limited` with `retry-after`; writes carry `ratelimit-limit` and `ratelimit-remaining`; reads not counted; windows reset (Write-limit test asserts 429, `retry-after` '60', remaining '2','1','0', ten GETs returning 200, and success after `clock.advance(60_000)`. PATCH and DELETE return 429 once the budget is spent.)
- met: Write budget belongs to the key, not the presented bytes (`return request.apiKey ? `key:${request.apiKey.id}` : `ip:${request.ip}`;` replaces the `slice(-12)` of the header. The forged-key test shows 'remaining' is still '1' on the real key's first write.)
- met: Failed authentications are throttled per client address and never affect a valid key from the same address (`options.failedAuth.take(`ip:${request.ip}`)` runs only in the `catch` for `UnauthorizedError`. The test shows 401, 401, 401, then 429, while a valid key from the same address still gets 200 and 201.)
- met: `GET /health` and `GET /openapi.json` are never limited (The auth hook returns early for `config.public`. The test makes 20 requests each and asserts 200 with no limit header.)
- met: Existing tests updated only where they asserted the old behaviour; docs in step; tests added for the four findings (Test helpers use `createRowFor` and `withoutSecret`. README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and PERMISSIONS are updated. Four new files under `test/security/`.)

Questions a reviewer would ask:

- Does `trustProxy` apply in production? If it is unset, `request.ip` is the proxy address and every client shares one failed-auth bucket. If it is set carelessly, X-Forwarded-For lets a client rotate addresses.
- Do the webhook create routes use the Idempotency-Key store? If so, the cached 201 body contains the secret and is replayable. Is that intended, or should the secret be excluded from the stored response?
- The sweep test lets an operator be refused wherever `grants('operator', ...)` is false. Which documented writes are admin-only, and does that match the task's 'an operator is allowed on all of them'?
- `docs/PERMISSIONS.md` no longer mentions `test/integration/permissions.test.ts`, which used to list the routes still open. Was that file removed or updated? It is not in the diff.
- The typed client and CLI are not touched. Does `client.webhooks.create` still type its result as `Webhook`, hiding the `secret` that callers now need, and should there be a client or CLI call for rotation?
- `readStrictInteger` treats an empty string as unset and falls back to the default. Is that the intended handling for `RATE_LIMIT_*=` set to empty, given the task says anything that is not a non-negative integer is rejected?

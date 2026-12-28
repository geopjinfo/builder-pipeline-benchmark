# Run E-smart-T37-s4

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 4 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 447/447 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 20 | record.json turns |
| Wall time (agent) | 18.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 38 / 10008 / 861022 / 50939 | record.json tokens |
| Cost | $1.66 | record.json costUsd (harness transcript) |
| Diff | +763 −87 in 43 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, logs/tasks/ea45cfb7-0af0-46d9-a6af-a5d335e55a86.md, src/modules/categories/openapi.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: none; patch size ratio 1.93 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 7 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 75 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.66 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.30 · module-builder 0.96 · security-auditor 0.12 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: write permissions are declared on the missing routes and enforced by a registration-time guard, secrets are removed from reads, the document and audit rows (with a scrub migration and a rotate endpoint), entity existence is checked in the same transaction, and the rate limiters are keyed by key id and by address. Tests exercise each behaviour; the remaining issues are an under-specified `WebhookCreated` schema, the unverified migration version and proxy-address handling, and some noise in the diff.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | WebhookCreated schema in the API document does not describe the webhook fields | `WebhookCreated: { type: 'object', ..., required: ['id', 'url', 'events', 'description', 'active', 'secret', 'failureCount', 'lastDeliveredAt', 'createdAt', 'upd` | It lists the fields as required but declares only `secret` under properties, so the create response is under-described for generated clients. It should compose with `allOf: [ref('Webhook'), ...]`. |
| P2 | Failed-auth budget is keyed on request.ip with no mention of proxy handling | `const decision = limiter.take(`ip:${request.ip}`);` | Behind a reverse proxy without `trustProxy`, every client shares one address. One guesser would then exhaust the failed-auth budget for everyone, and legitimate typos would also get 429. Nothing in the diff or docs addresses this. |
| P2 | Migration version 103 is not shown to be free | `export const scrubAuditMigration: Migration = {
  version: 103,` | The comment says core versions start at 100, but the diff does not show which of 100-102 are taken. A collision or ordering problem would break startup. The test only checks the migration by name. |
| P2 | rotate-secret documentation omits the 400 and the security responses | `responses: {
          '200': jsonResponse('The webhook id and its new signing secret', ref('WebhookSecret')),
          '404': errorResponse('No such webhook')` | The task requires a malformed id to give 400, and the route does, but the document does not say so. This is minor documentation drift. |
| nit | Task transcript committed under logs/ | `+++ b/logs/tasks/ea45cfb7-0af0-46d9-a6af-a5d335e55a86.md` | It is a copy of the task prompt, including the line 'Use the build-module-pipeline skill', and is unrelated to the service. |
| nit | Stray blank lines and an unused destructured variable | `const { secret: _secret, ...webhook } = toWebhookWithSecret(row);` | The unused `_secret` may trip lint rules. The double blank lines before `assertEntityExists` in both services are inconsistent with the surrounding style. |

Acceptance points:

- met: F1: viewer gets 403 forbidden on every documented non-GET operation and on no documented read; operator allowed on all (Added `{ config: { permission: 'categories:write' } }` on PATCH/DELETE /categories/:id, 'tags:write' on all tag writes including attach/detach, 'notes:write' on /notes and /notes/batch, and 'recurring-rules:write' on /recurring-rules/run-due. test/integration/write-permissions.test.ts walks the OpenAPI document and the registered routes with viewer and operator keys. 'x-permission' was added to the category, tag and note docs only; I could not confirm run-due and tag attach/detach are documented with it.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (registerAuth adds `app.addHook('onRoute', ...)` that throws `Route ${methods} ${route.url} declares no config.permission and is not public`. Test: 'refuses at registration a route that declares neither a permission nor public'.)
- met: F2: secret appears only in the create reply (single and batch); not in get, list, update, API document or audit rows (`toWebhook` strips the secret, `WebhookWithSecret` is returned only by `create`/`createMany`, and the create audit row uses `after: publicRow`. The `secret` property was removed from the `Webhook` schema. Migration 103 `scrub_webhook_audit_secrets` uses `json_remove(... '$.secret')` on existing rows. Tests: 'shows the secret in the single and batch create replies and nowhere after', 'scrubs secrets from audit rows written before the fix'.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }; new secret signs deliveries and ping, old one does not; viewer 403, unknown 404, malformed 400, audited without the secret, documented with its permission (`return service.rotateSecret(id, request.actor, request.id)` under `permission: 'webhooks:write'`. `ping` now uses `findWithSecret`. The audit action is 'webhook.secret_rotated' with public rows. Test 'rotates the secret...' compares `signPayload(body.secret, ...)` with `signPayload(created.secret, ...)`. The doc entry carries `'x-permission': 'webhooks:write'`.)
- met: F3: attachment or note with a missing entity, or an id of another type, is 400 validation_error with an issue at path entityId, for every accepted entity type; a batch with one bad row writes nothing (`assertEntityExists` maps each entityType to `repos.X.exists`, with the 4 types for attachments and the 4 for notes, and throws `ValidationError(..., [{ path: 'entityId', ... }])` inside the transaction. test/modules/entity-existence.test.ts covers missing, wrong-type and valid ids per type, plus the batch case.)
- met: F4: config exposes rateLimit.writesPerMinute / failedAuthPerMinute with defaults 120/20, rejects non-non-negative-integer values naming the variable, 0 turns the limit off (`readLimit` rejects with `${name} must be a non-negative integer`. `buildApp` registers a limiter only when the value is > 0. Tests in rate-limit-production.test.ts cover defaults, 'abc', '-1', '1.5', '10x' and whitespace.)
- met: F4: buildApp without the option limits nothing and sends no limit header; with it, 429 rate_limited + retry-after; writes carry ratelimit-limit/remaining; reads uncounted; one-minute reset (`const limits = options.rateLimit; ... if (limits && limits.writesPerMinute > 0)`. The limiter skips `!request.apiKey || !methods.has(request.method)`. Tests assert 429, `retry-after` '60', `ratelimit-remaining`, uncounted GETs and the reset after `clock.advance(60_000)`.)
- met: F4: write budget keyed to the key, not the presented bytes; failed auths throttled per address and never affect a valid key; /health and /openapi.json never limited (The limiter key is now `` `key:${request.apiKey.id}` `` instead of the old `apiKey.slice(-12)`. Failed auths go through `createFailedAuthLimit` keyed by `ip:${request.ip}`, invoked only on `UnauthorizedError`. Tests: 'never lets a forged look-alike key consume it', 'leaves a valid key alone', 'never limits /health or /openapi.json'.)
- met: Existing tests updated only where they asserted old behaviour; docs kept in step; tests added for the four findings (Webhook get/deepEqual tests drop `secret`; fixtures for attachments and notes create real entities; README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and PERMISSIONS were updated; four new test files were added.)

Questions a reviewer would ask:

- Is POST /webhooks ever replayed through the Idempotency-Key store (the client exposes `idempotencyKey` for it)? If so, the secret would be persisted in the stored response and replayed, which weakens 'shown once'.
- Do `exists()` on entries, invoices, payments and counterparties ignore soft-deleted or archived rows? Should a deleted entity count as existing?
- test/integration/permissions.test.ts is not in the diff, and PERMISSIONS.md used to say it lists the open routes. Does that file still exist and still make sense, or is it now stale?
- Do the docs for run-due and the tag attach/detach routes already carry `x-permission`? The diff changes it for categories, tags and notes only.
- Which core migration versions exist (100-102 or more)? Is 103 unique?
- Is the app deployed behind a proxy, and should `trustProxy` or a forwarded-for address feed the per-address failed-auth limit?

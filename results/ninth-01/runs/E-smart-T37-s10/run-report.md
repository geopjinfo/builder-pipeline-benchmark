# Run E-smart-T37-s10

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 10 · manifest 25212c4fc0d984b3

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
| Turns | 18 | record.json turns |
| Wall time (agent) | 16.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 34 / 7551 / 686047 / 43100 | record.json tokens |
| Cost | $1.27 | record.json costUsd (harness transcript) |
| Diff | +683 −69 in 38 files | record.json diff |
| Scope | superset; extra files: logs/tasks/4b4e02dc-e1ff-43d7-90d8-d7c19bf7b06c.md, src/core/migrations.ts, src/modules/entity-ref.ts, src/modules/webhooks/migration.ts; forbidden touched: src/core/migrations.ts; patch size ratio 1.71 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 49 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.27 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.26 · module-builder 0.80 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings with a safe-by-default route guard, secret-free read paths plus a scrub migration and rotation endpoint, entity existence checks inside the create transaction, and key-id-based limiters that run after authentication. The tests are meaningful, including a sweep over the generated API document and a forged-key case. The main reservation is an unrequested global tightening of integer env parsing, plus minor documentation and housekeeping nits.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Integer parsing tightened for every existing environment variable | `-  const parsed = Number.parseInt(raw, 10);
+  const parsed = /^\d+$/.test(raw.trim()) ? Number.parseInt(raw, 10) : Number.NaN;` | `readInteger` is shared. Values such as `PORT=3000abc`, `JOB_CONCURRENCY=2.5` or `JOB_POLL_INTERVAL_MS=500ms` were previously accepted as a number and now stop startup. The task asked for strictness only for the two new variables and said to keep everything else as it is. The change is undocumented and has no test for the existing variables. |
| P2 | Requests refused with 403 never count against the write budget | `authorize(key, request.routeOptions.config.permission);
    options.apiKeys.touch(key.id);
    request.apiKey = key;` | `request.apiKey` is set only after `authorize` passes, and `keyFor` returns undefined without it. A valid read-only key can therefore issue unlimited refused writes without ever being throttled. This probably matches the task, since only permitted writes spend budget, but the behaviour is neither stated nor tested. |
| nit | rotate-secret documents only 200 and 404 | `'200': jsonResponse('The webhook id and its new secret', ref('WebhookSecret')),
          '404': errorResponse('No such webhook'),` | The route also returns 400 for a malformed id and 403 for a viewer. Check whether the other operations in this API document list these responses. |
| nit | Duplicate import and stray blank line | `import type { RateLimiter } from './rate-limit.js';
import { AppError } from '../../shared/errors.js';` | `auth.ts` already imports from `'../../shared/errors.js'`; merge the two imports. `app.ts` also gains an extra blank line after `registerRateLimit`. |
| nit | Task log committed to the repository | `logs/tasks/4b4e02dc-e1ff-43d7-90d8-d7c19bf7b06c.md (new file: "Use the build-module-pipeline skill installed in this repository for this task.")` | This is a copy of the task prompt and is not part of the change. |

Acceptance points:

- met: F1: viewer gets 403 forbidden on every documented non-GET operation and on no documented GET (Permissions added, e.g. `app.patch('/categories/:id', { config: { permission: 'categories:write' } }, ...)`, `app.post('/recurring-rules/run-due', { config: { permission: 'recurring-rules:write' } }, ...)`, and the tags and notes routes. Test 'refuses a viewer with 403 forbidden on every documented non-GET operation and on no documented GET' walks the generated API document.)
- met: F1: operator allowed on all documented operations (Test 'allows an operator on every documented operation except key management' asserts only `notEqual(..., 403)`, and it skips `/api-keys`. The skip is probably legitimate because key management is admin-only, but the task says 'all of them'.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', ...)` throws `Route ... declares no permission (config.permission) and is not public`. Test 'fails at startup when a route declares no permission'.)
- met: F2: secret shown only in single and batch create replies; absent from get, list, update, API document schema and audit rows (`toWebhook` strips the secret, `create` audits `after: audited`, and `secret` is removed from the `Webhook` schema and added to `WebhookCreated`. Test 'shows the secret in the create replies only' checks get, list, patch and audit bodies.)
- met: F2: pre-existing audit rows no longer carry the secret (`scrubAuditMigration` runs `json_remove(before_json, '$.secret')` and the same for `after_json`. Test 'scrubs the secret from audit rows written before the fix'.)
- met: F2: POST /webhooks/:id/rotate-secret replaces the secret, answers 200 { id, secret }, and later deliveries are signed with the new secret only (`rotateSecret` returns `{ id, secret }`. `ping` and `activeFor` use `findSigning`/`toSigningWebhook`. Test compares `x-ledger-signature` with `signPayload(body.secret, ...)` and asserts it differs from `signPayload(created.secret, ...)`.)
- met: F2: rotation is a write: viewer 403, unknown id 404, malformed id 400, audited without the secret, documented with its permission (The route uses `permission: 'webhooks:write'` and parses `idParamSchema`. The audit action is `webhook.secret_rotated` with secret-free before/after. The API document entry has `'x-permission': 'webhooks:write'`. Test 'is a write: viewer 403, unknown id 404, malformed id 400, documented with its permission'.)
- met: F3: attachment or note whose entity is missing or of another type is refused with 400 validation_error and an issue at path entityId, for every entity type; a batch with one bad row writes nothing; valid rows still accepted (`assertEntityExists` throws `ValidationError(..., [{ path: 'entityId', ... }])` inside the `transaction` of `create`. Tests loop over every type for missing and foreign ids, plus 'writes nothing when one row of a batch is bad'.)
- met: F4: loadConfig exposes rateLimit.writesPerMinute and failedAuthPerMinute with defaults 120 and 20; invalid values rejected naming the variable; 0 turns a limit off (`rateLimit: { writesPerMinute: readInteger(env, 'RATE_LIMIT_WRITES_PER_MINUTE', ...), ... }`. buildApp only builds a limiter when the value is > 0. Config tests cover '-1', 'abc', '1.5', '10x'.)
- met: F4: buildApp rateLimit option; without it nothing is limited and no header is sent (`options.rateLimit && ... > 0` guards both limiters. Test 'limits nothing and sends no limit header without the option', with a presence control.)
- met: F4: 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads not counted; one-minute windows reset (Test 'answers 429 rate_limited with retry-after after the budget, counts only writes, and resets' checks headers, 20 reads, and `clock.advance(60_000)`.)
- met: F4: write budget belongs to the resolved key, not the presented bytes; failed auth throttled per address and never affects a valid key; health and openapi never limited (`keyFor` returns `request.apiKey ? `key:${request.apiKey.id}` : undefined`, and failed auth uses `failedAuth.take(request.ip)`. Tests: padded key shares a bucket, forged key with the same suffix consumes nothing, a valid key still gets 200 while the address is blocked.)
- met: Docs in step; existing tests updated only where they asserted the old behaviour; tests added for all four findings (README, CONVENTIONS, ERROR_CODES and PERMISSIONS updated. Four new test files under test/security. Edits to existing tests only add real entity ids or drop `secret` from expected objects.)

Questions a reviewer would ask:

- Does `test/integration/permissions.test.ts`, which PERMISSIONS.md said listed the routes that were still open, still exist? If so, why did it need no update?
- Do the typed client (`client.webhooks`) and the CLI still declare `secret` on the webhook read type, and is a rotate-secret call missing there? Neither is in the diff.
- Does the create path use the same secret format as `randomUUID().replace(/-/g, '')`, so a rotated secret looks like an original one?
- Do domain events or the outbox for webhook creation carry the webhook object, and so the secret, in their payload?
- Is it intended that `readInteger` now rejects values like `3000abc` for PORT and the job settings?
- Is rewriting historical audit rows in `audit_log` through a migration an accepted exception to the append-only audit trail?

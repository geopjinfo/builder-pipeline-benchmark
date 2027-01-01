# Run B-T37-s1

Arm B (plain) · task T37 (security-audit) · seed 1 · manifest db8ea492df448594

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
| Turns | 43 | record.json turns |
| Wall time (agent) | 12.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 84 / 33494 / 3674468 / 120809 | record.json tokens |
| Cost | $1.19 | record.json costUsd (harness transcript) |
| Diff | +554 −153 in 40 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/api/openapi/types.ts, src/cli/commands/webhooks.ts, src/modules/entity-refs.ts, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: none; patch size ratio 1.6 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/rate-limit.test.ts (3 to 7 tests); test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 8 tests); test/modules/attachments.test.ts (13 to 15 tests); test/modules/notes.test.ts (12 to 14 tests); test/modules/webhooks.test.ts (12 to 16 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 4 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 42 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.19 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.05 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/shared/shared.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close four security findings: permissions on every write route, webhook secret rotation and hiding, entity checks for attachments and notes, rate limits | record.json agentCommits |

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

Summary: The change meets all four findings: routes now declare permissions with a registration-time guard, secrets are removed from reads, the document and audit rows (with rotation added), entity existence is checked inside the transaction, and key-id and address-keyed limits are in place; the tests are meaningful and I found no P0 or P1 defects. Remaining issues are minor: a tightened integer parser that affects unrelated variables, a migration tested only as raw SQL, a permission sweep that skips operations without `x-permission`, and an untested per-address limit.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Integer parsing tightened for every environment variable, not only the new ones | `-  const parsed = Number.parseInt(raw, 10);
-  if (!Number.isFinite(parsed) \|\| parsed < 0) {
+  const parsed = /^\d+$/.test(raw.trim()) ? Number.parseInt(raw,` | `readInteger` is shared with PORT, JOB_POLL_INTERVAL_MS and JOB_CONCURRENCY. A value such as `PORT=8080abc` or `1.5` used to be read as an integer and now stops the server at startup. The task said to keep everything else as it is. Only the rate-limit variables are tested for the stricter rule. |
| P2 | Audit-scrub migration is tested only by running its SQL directly | `version: 103,
...
ctx.db.exec(scrubAuditSecretsMigration.up);` | The test never goes through `runMigrations`. It does not show that the migration is applied to an existing database whose applied versions may already be above 103, or that 103 does not collide with another module's version. If the runner skips versions at or below the current maximum, old audit rows keep their secrets. |
| P2 | Permission sweep silently skips documented operations that have no x-permission | `if (permission === undefined) continue;` | The finding expects 403 for a viewer on every documented non-GET operation. A documented write with no `x-permission` is skipped rather than failing the test. The registration-time check covers the route itself, but the sweep does not prove the document and routes agree. |
| P2 | Per-address behaviour of the failed-auth limit is untested and depends on request.ip | `options.limits?.takeFailedAuth(reply, request.ip);` | `app.inject` always uses one address, so no test shows that a second address has its own budget. Nothing shows how `request.ip` is derived behind a proxy (trustProxy). Behind a proxy every client could share one bucket, or the header could be spoofed. |
| nit | Rotate-secret OpenAPI entry documents 404 but not the 400 it returns for a malformed id | `'200': jsonResponse('The id and the new secret', ref('RotatedWebhookSecret')),
'404': errorResponse('No such webhook'),` | The route parses the id with `parseWith(idParamSchema, ...)`, which answers 400. The task asks for the 400 and for the document to stay in step with the API. |
| nit | Unknown routes no longer touch the key or set request.apiKey | `if (request.is404) {
  request.actor = { kind: 'api-key', id: key.id };
  return;
}` | Before this change a valid key on an unknown route still reached `options.apiKeys.touch(key.id)`. Last-used tracking now skips those requests. The effect is small but it was not asked for. |
| nit | Exported registerRateLimit and its options removed without mention | `-export function registerRateLimit(app: FastifyInstance, options: RateLimitOptions): RateLimiter {` | It was not used in production, but it was public API (`methods`, `exemptPrefixes`). Nothing in the change records the removal. |
| nit | Ambiguous assertion on the audit reply shape | `assert.equal(audit.json().data?.length ?? audit.json().length, 2);` | The test does not commit to the audit endpoint's response shape, so it passes under two different shapes. |

Acceptance points:

- met: F1: a viewer is refused with 403 forbidden on every documented write and on no documented read; an operator is allowed on all of them (Added `{ config: { permission: 'categories:write' } }`, `'tags:write'`, `'notes:write'` and `'recurring-rules:write'` to the previously open routes. Test 'refuses a viewer on every documented write and no documented read; the operator passes both' walks the OpenAPI document. Test 'refuses a viewer on the undocumented write routes too' covers the rest.)
- met: F1: a safeguard so a route can never be open to every authenticated key by accident (`requireDeclaredAccess(app)` throws `Route ... declares neither a permission nor config.public` at registration. `authorize` now does `throw new ForbiddenError('This route declares no permission')`. Tests: 'registers no route without a permission or config.public' and 'refuses to register a route that declares neither'.)
- met: F2: the secret appears only in the single and batch create replies; no read, list, update reply, API document schema or audit row carries it (`secret: row.secret` removed from `toWebhook`; `WebhookWithSecret` is returned only by `create`. Audit records `after: visible`. `secret` removed from the `Webhook` schema and `required`; `CreatedWebhook` added. Test 'shows the secret only in the create replies'. `scrubAuditSecretsMigration` cleans old audit rows.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }, new secret signs deliveries including ping, old one no longer signs (Route `app.post('/webhooks/:id/rotate-secret', { config: { permission: 'webhooks:write' } } ...)`. `ping` now uses `findWithSecret`. Test 'rotates the secret: new one shown once, new one signs, old one no longer does' compares `x-ledger-signature` with both secrets.)
- met: F2: rotation is refused for a viewer, 404 for an unknown id, 400 for a malformed id, audited without the secret, and documented with its permission (Test 'refuses a viewer on rotation, answers 404 and 400, and documents the route' checks `paths['/webhooks/{id}/rotate-secret'].post['x-permission']`. Audit action `webhook.secret_rotated` records `before: existing, after: this.get(id)`, which carry no secret.)
- met: F2: the signature scheme is unchanged (`deliver` is untouched apart from the `WebhookWithSecret` type on `hook`.)
- met: F3: attachments and notes whose entity does not exist or has another type are refused with 400 validation_error and an issue at path entityId, for every accepted type; a batch with one bad row writes nothing (`assertEntityExists(this.deps.repos, input.entityType, input.entityId)` inside the transaction throws `new ValidationError('Request validation failed', [{ path: 'entityId', ... }])`. Tests 'refuses an entity that does not exist or has another type, writing nothing' in attachments and notes, and 'accepts every entity type with an entity of that type'.)
- met: F4: config exposes rateLimit.writesPerMinute and failedAuthPerMinute with defaults 120 and 20; a bad value is rejected with the variable named; 0 turns the limit off (`rateLimit: { writesPerMinute: readInteger(env, 'RATE_LIMIT_WRITES_PER_MINUTE', ...), ... }`. Test 'reads the rate limits, defaults them, accepts 0 and names a bad variable'. `settings.writesPerMinute > 0 ? new RateLimiter(...) : null`.)
- met: F4: buildApp takes rateLimit; without it nothing is limited and no limit header is sent (`limits: options.rateLimit ? new RequestLimits(clock, options.rateLimit) : undefined`. Test 'limits nothing and sends no limit header without the option'.)
- met: F4: over a limit the answer is 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads are never counted; one-minute windows reset (`takeWrite` sets `ratelimit-limit`/`ratelimit-remaining` and `retry-after`, and is only called when `isWriteMethod(request.method)`. Test checks the 429 body, `retry-after` '60', the reads, and `clock.advance(60_000)` resetting the window.)
- met: F4: the write budget belongs to the key id, so a forged lookalike key never consumes the real key's budget; failed authentications are throttled per address and never affect a valid key (`this.writes.take(keyId)` keyed by `key.id`, not by header bytes. Tests 'never charges a forged key that resembles a real one to the real key' and 'throttles failed authentications per address without touching a valid key'.)
- met: F4: GET /health and GET /openapi.json are never limited (Both are `config.public`, so `registerAuth` returns before any limiter call. Test loops 5 requests on each with the budgets exhausted.)
- met: Keep everything else as it is; update only tests that assert old behaviour; keep docs in step; add tests (Changed tests were ones that used fake entity ids or read the secret back. README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and PERMISSIONS are updated, and new tests cover all four findings. One out-of-scope behaviour change: `readInteger` is tightened for every variable (see findings).)

Questions a reviewer would ask:

- Does the idempotency store keep and replay the create-webhook reply? If so, the plaintext secret persists in that table. Is that intended?
- Does creating a webhook publish a domain event or outbox row whose payload includes the entity, and so the secret?
- Why was `readInteger` tightened for every variable instead of only the two new ones? Is the PORT/JOB_* behaviour change intended?
- Does the migration runner apply version 103 to a database that has already applied higher versions? Is there a test that goes through `runMigrations`?
- Does `PATCH /webhooks/:id` leave the stored secret intact so later deliveries keep signing with it? No test checks a signature after an update.
- Do `exists()` on entries, invoices and payments treat soft-deleted or voided rows as existing?
- Is `trustProxy` configured, so that `request.ip` identifies the real client in production?

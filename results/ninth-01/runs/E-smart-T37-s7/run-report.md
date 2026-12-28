# Run E-smart-T37-s7

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 7 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 438/438 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 18 | record.json turns |
| Wall time (agent) | 11.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 32 / 8439 / 692636 / 49598 | record.json tokens |
| Cost | $1.31 | record.json costUsd (harness transcript) |
| Diff | +678 −91 in 35 files | record.json diff |
| Scope | superset; extra files: logs/tasks/605a86e5-5a75-489f-b3d5-00021977b022.md, src/core/audit.ts; forbidden touched: none; patch size ratio 1.74 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 4 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 49 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour stated: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.31 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.28 · module-builder 0.77 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: it adds the missing permissions plus an onRoute registration guard, removes the secret from every read path and audit row and adds an audited rotate-secret, adds same-type existence checks inside the transaction, and adds per-key and per-address limiters keyed by key id and client address. The tests cover each finding and the docs are updated. The remaining issues are minor: legacy audit rows still hold secrets in the DB, refused writes are not counted against the budget, and a possible idempotency-store copy of the secret is unverified.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Legacy audit rows still hold secrets at rest; they are only masked on read | `before: row.before_json === null ? null : withoutSecret(row.entity_type, JSON.parse(row.before_json)),` | Rows written before this change keep the secret in `before_json`/`after_json`. The API no longer returns it, but a DB dump or backup still has the leaked secrets, and no migration scrubs them. Rotation mitigates this, but the change does not say so. |
| P2 | Refused writes do not consume the write budget | `authorize(key, request.routeOptions.config.permission);` | `authorize` runs in the auth hook and throws before the rate-limit hook counts the request, so a key (for example a viewer) can send unlimited refused POST/PATCH/DELETE. In the other direction, a POST to an unknown path with a valid key is counted (`!request.is404` skips only authorize). This is probably acceptable, but the behaviour is unspecified and untested. |
| nit | Stray task-prompt log committed | `diff --git a/logs/tasks/605a86e5-5a75-489f-b3d5-00021977b022.md b/logs/tasks/605a86e5-5a75-489f-b3d5-00021977b022.md` | A copy of the task prompt, starting with 'Use the build-module-pipeline skill...', is added under logs/ and has no role in the service. |
| nit | Route-table half of the viewer test may be vacuous | `void app;
  db.close();
  return routes;` | `routeTable()` never awaits `app.ready()` before closing the DB. If routes are registered inside plugins, `onRoute` has not fired yet and the table is empty, so the test relies only on the OpenAPI document. The `operations.length > 100` assert would not catch this. |
| nit | Rate-limit hook depends on apiKey being null, not merely absent | `if (request.apiKey === null \|\| !methods.has(request.method)` | If `registerRateLimit` is ever used without `registerAuth`, `apiKey` is undefined and `request.apiKey.id` throws. `!request.apiKey` is safer. |
| nit | Unchecked cast in ping | `const hook = this.deps.repos.webhooks.findWithSecret(id) as WebhookWithSecret;` | A delete between `get` and `findWithSecret` would give undefined and a 500 instead of 404. It is very unlikely, but the cast hides it. |

Acceptance points:

- met: F1: a viewer gets 403 forbidden on every documented non-GET operation and on no documented read; an operator is allowed on all (Permissions added: `app.patch('/categories/:id', { config: { permission: 'categories:write' } }`, `app.post('/notes', { config: { permission: 'notes:write' } }`, `app.post('/recurring-rules/run-due', { config: { permission: 'recurring-rules:write' } }`, and the tag routes. Test: 'refuses a viewer on every non-GET operation of the API document and the route table...')
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', ...)` throws `declares neither config.permission nor config.public`; `authorize` now throws `ForbiddenError('This route declares no permission')`. Test: 'fails at registration when a route declares neither a permission nor public')
- met: F2: the secret appears only in the create reply (single and batch); not in get, list, update, the API document or audit rows (`secret` removed from `Webhook` and `toWebhook`; `WebhookWithSecret` is returned only by `create`/`createMany`; `const { secret: _secret, ...stored } = created;` before audit; `withoutSecret` in `AuditLog.record` and `toRow`; `secret` removed from the `Webhook` schema in openapi.ts. Test: 'shows the secret only on create (single and batch) and never again')
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }; the new secret signs deliveries and the test ping, the old one does not (`return { id, secret };` in `rotateSecret`; `ping` and `activeFor` read via `findWithSecret`/`toStored`. Test: 'rotates the secret: 200 { id, secret }, new secret signs, old one does not...')
- met: F2: rotation is a write (viewer 403, unknown id 404, malformed id 400), is audited without the secret, and is documented with its permission (`{ config: { permission: 'webhooks:write' } }`; `idParamSchema` parse; audit action `webhook.secret_rotated`; openapi `'x-permission': 'webhooks:write'`. Test: 'refuses a viewer, 404 for an unknown id, 400 for a malformed id, and documents the route')
- met: F3: attachments and notes whose entity is missing or of another type get 400 validation_error with an issue at entityId, for every accepted entity type; a batch with one bad row writes nothing (`assertEntityExists` in both services: `throw new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])`, run inside `transaction`. Tests cover every type for both modules, plus the batch count unchanged.)
- met: F4: loadConfig exposes rateLimit.writesPerMinute and failedAuthPerMinute with defaults 120 and 20; an invalid value is rejected with an error naming the variable; 0 turns the limit off (`readStrictInteger` throws `${name} must be a non-negative integer`; defaults `{ writesPerMinute: 120, failedAuthPerMinute: 20 }`; the buildApp wiring skips a limiter at 0. Test: 'reads the limits from the environment, rejects bad values and lets 0 mean off')
- met: F4: buildApp takes rateLimit; without it nothing is limited and no limit header is sent (`options.rateLimit?.writesPerMinute ?? 0`; the unlimited app in the test has `ratelimit-limit` undefined)
- met: F4: 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads are not counted; one-minute windows reset (`reply.header('retry-after', ...)`, `setHeaders(reply, decision, ...)`; the hook counts only methods in `methods`. Test: 'limits writes per key with headers, never counts reads, and resets after a minute')
- met: F4: the write budget belongs to the key (a lookalike forged key never consumes it); failed auth is throttled per address and never affects a valid key (`limiter.take(`key:${request.apiKey.id}`)` replaces the `slice(-12)` of the header; `onFailure` is called only on `UnauthorizedError` and keyed `ip:${request.ip}`. Tests: 'never lets a forged key that ends like a real one consume the real budget', 'throttles failed authentication per address without touching a valid key...')
- met: F4: GET /health and GET /openapi.json are never limited (These routes are `public`, so auth skips `onFailure`; the write hook has `exempt` prefixes; the test hits both 10 times after exhaustion.)
- met: Existing tests kept or updated only where they asserted the old behaviour; docs in step; tests added for the four findings (The CLI, client and module tests now create real entities; webhook tests strip the secret before comparing; README, CONVENTIONS, ERROR_CODES and PERMISSIONS updated; test/security/findings.test.ts added. Hidden tests 22/22, regressions 0.)

Questions a reviewer would ask:

- [object Object]
- [object Object]
- [object Object]
- [object Object]
- [object Object]
- [object Object]
- [object Object]

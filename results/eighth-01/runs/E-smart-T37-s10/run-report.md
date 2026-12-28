# Run E-smart-T37-s10

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 10 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 455/455 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 19 | record.json turns |
| Wall time (agent) | 11.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 32 / 8473 / 640404 / 42420 | record.json tokens |
| Cost | $1.39 | record.json costUsd (harness transcript) |
| Diff | +782 −86 in 40 files | record.json diff |
| Scope | superset; extra files: logs/tasks/ff520f7a-2c19-4fbb-a746-278c597f722c.md, src/api/openapi/types.ts, src/modules/entity-ref.ts, src/shared/errors.ts; forbidden touched: none; patch size ratio 1.97 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 6 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 55 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.39 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.25 · module-builder 0.93 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings with a registration-time guard for missing permissions, a secret-free `Webhook` type plus rotation, a type-aware entity existence check, and id-keyed write and per-address failed-auth limiters, backed by tests that exercise every documented operation and every registered route. The main gap is that secrets already written to historical audit rows are neither scrubbed nor forced to rotate, so the audit-row leak persists on existing data.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Existing audit rows (and any outbox events) keep the leaked secrets; no scrub | ``const { secret: _secret, ...publicView } = created;
      this.deps.audit.record({ actor, action: 'webhook.created', entityType: 'webhook', entityId: created.i` | The fix only stops new audit rows from carrying the secret. The finding was reproduced on a running instance, whose stored `webhook.created` and update rows already hold `secret` in their before/after JSON. `GET /audit` will keep returning them to any key that can read audit, until the secret is rotated. No migration or scrub of old rows is included, and nothing forces rotation. If event payloads were derived from the same objects, historical outbox rows have the same exposure. |
| P2 | Batch validation issue has no row index | ``throw new ValidationError('Invalid entityId', [{ path: 'entityId', message: `no ${entityType} with id ${entityId}` }]);`` | In a batch the client cannot tell which row failed, because the path is a bare `entityId`. This matches the literal requirement but is poor diagnostics. Mentioning the bad id in the message partly offsets it. |
| nit | Redundant lookups in rotate and ping | ``this.get(id);
    return transaction(this.deps.db, () => {
      const secret = this.deps.repos.webhooks.rotateSecret(id);
      if (secret === undefined) {`` | `get` already throws not-found and `rotateSecret` returns undefined for an unknown id, so one check would do. `ping` has the same double lookup (`this.get(id)` then `findWithSecret`). |
| nit | Task prompt copy committed under logs/ | ``logs/tasks/ff520f7a-2c19-4fbb-a746-278c597f722c.md`` | A task transcript file is not part of the service change and adds noise to the diff. |

Acceptance points:

- met: F1: viewer gets 403 forbidden on every documented non-GET operation and on no documented GET (Permissions added: `app.patch('/categories/:id', { config: { permission: 'categories:write' } }`, `app.post('/notes/batch', { config: { permission: 'notes:write' } }`, tags routes, `/recurring-rules/run-due`. Test 'refuses a viewer with 403 forbidden on every documented non-GET operation and on no documented GET'.)
- met: F1: operator is allowed on all of them (viewer-writes.test.ts asserts an operator gets neither 403 nor 401 on every registered route. It skips `/api-keys` with `if (op.url.startsWith('/api-keys')) continue; // key management stays admin-only`, so documented api-keys writes remain refused for an operator. This is a judgement call (see questions).)
- met: F1: safeguard so a route can never be open to every key by accident (`app.addHook('onRoute', ...)` throws `declares neither config.permission nor config.public`; `authorize` now throws `ForbiddenError('This route declares no permission')`. Test 'fails at registration when a route declares neither a permission nor public'.)
- met: F2: secret absent from get, list, update replies, the API document and audit rows; shown once on single and batch create (`secret: row.secret` removed from `toWebhook`; `WebhookWithSecret` is returned only by `create`/`createMany`; `"secret"` removed from the `Webhook` schema; the create audit uses `after: publicView`. Test 'shows the secret once, in create and batch create, and never returns it from get, list, update, deliveries or the audit trail'. This holds for new audit rows only (see findings).)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }; deliveries and ping signed with the new secret, old one no longer signs; signature scheme unchanged (`rotateSecret` returns `{ id, secret }`; `ping` and `deliver` use `findWithSecret`/`activeFor` (`WebhookWithSecret`). Test 'rotates: 200 { id, secret }, new signs, old no longer signs, audited without the secret' compares HMACs.)
- met: F2: rotation refused for a viewer, 404 for unknown id, 400 for malformed id, audited without the secret, in the API document with its permission (`permission: 'webhooks:write'`; `idParamSchema` parse; `this.audit.record({ ... action: 'webhook.secret_rotated' ...})` with no before/after; openapi `'x-permission': 'webhooks:write'`. Tests 'refuses a viewer, answers 404 ... 400' and 'documents the rotation with its permission'.)
- met: F3: attachment or note whose entity is missing or of another type is refused as 400 validation_error with an issue at path entityId, for every accepted entity type (`assertEntityExists` throws `new ValidationError('Invalid entityId', [{ path: 'entityId', ... }])`. entity-refs.test.ts loops over attachment types entry/invoice/payment/counterparty and note types account/entry/invoice/counterparty, covering missing and wrong-type ids.)
- met: F3: a batch with one bad row writes nothing; valid entities still accepted (Test 'writes nothing from a batch with one such row' checks both totals are 0. Existing tests moved to real entities via `createEntityOf`.)
- met: F4: loadConfig exposes rateLimit.writesPerMinute and failedAuthPerMinute, defaults 120 and 20, invalid values rejected naming the variable, 0 turns off (`readStrictInteger` throws `${name} must be a non-negative integer`; `rateLimit: { writesPerMinute: 120, failedAuthPerMinute: 20 }`; the `if (writes)` and `failedAuth ? ... : {}` guards. Tests in 'rate limit configuration'.)
- met: F4: buildApp takes rateLimit; without it nothing is limited and no limit header is sent (`rateLimit?: { writesPerMinute: number; failedAuthPerMinute: number }`; the first app test asserts 30 writes and `ratelimit-limit` undefined.)
- met: F4: over a limit 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads not counted; one-minute windows reset (Test 'answers 429 rate_limited with retry-after after the write budget, counts only writes, and resets each minute'. `setHeaders` now uses `nowMs` from the injected clock instead of `Date.now()`.)
- met: F4: write budget keyed to the key, not the presented bytes; failed auths throttled per address and never affect a valid key (`return request.apiKey ? `key:${request.apiKey.id}` : undefined;` and `limiter.take(`ip:${request.ip}`)` called only from the auth catch. Tests 'keeps a budget per key, and a forged key ...' and 'throttles failed authentications per address and never affects a valid key'.)
- met: F4: GET /health and /openapi.json never limited (Public routes return early in auth; `keyFor` yields undefined with no apiKey. The test loops 10 requests each after the budget is spent.)
- met: Existing tests updated where they asserted old behaviour; documentation in step; tests added for the four findings (README, CONVENTIONS, ERROR_CODES and PERMISSIONS updated; new test files viewer-writes, webhook-secrets, entity-refs and rate-limit-config; webhook get tests now compare without the secret.)

Questions a reviewer would ask:

- Should historical audit and event rows be scrubbed of webhook secrets (a migration), or is rotation of every existing secret the intended remediation?
- Does the idempotency store persist or replay the create reply? If so, the signing secret is stored at rest and returned again on replay of a keyed `POST /webhooks`; is that acceptable under 'shown once'?
- Operators are still refused on documented api-keys writes. Is keeping key management admin-only the intended reading of 'an operator is allowed on all of them'?
- The failed-auth throttle keys on `request.ip`. Is `trustProxy` configured for production? Behind a proxy every client would share one 20/min budget, which is a self-inflicted lockout risk.

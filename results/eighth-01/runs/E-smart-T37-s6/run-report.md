# Run E-smart-T37-s6

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 6 · manifest 9d732c413b059799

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
| Turns | 23 | record.json turns |
| Wall time (agent) | 16.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 40 / 9541 / 878408 / 48707 | record.json tokens |
| Cost | $1.83 | record.json costUsd (harness transcript) |
| Diff | +762 −84 in 45 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, logs/tasks/4bccf0d7-cf99-4191-b368-7e42a485e6ec.md, src/api/openapi/types.ts, src/core/migrations.ts, src/modules/categories/openapi.ts, src/modules/notes/openapi.ts, src/modules/recurring-rules/openapi.ts, src/modules/tags/openapi.ts, src/shared/errors.ts; forbidden touched: src/core/migrations.ts; patch size ratio 1.92 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 6 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 81 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.83 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.31 · module-builder 1.17 · security-auditor 0.13 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: routes now declare permissions with a registration-time guard, secrets are removed from replies, documents and audit rows with a working rotation endpoint, entity existence and type are checked, and two env-driven limiters key on the resolved key id and on the client address. The main block is that the failed-auth limit skips unmatched URLs, so key guessing there is unthrottled and distinguishable (404 for a valid key, 401 otherwise). There are also minor risks around the cast dispatch, the check running outside the transaction, and idempotent replay of the secret.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Failed-auth throttle is bypassed by guessing keys on a non-existent URL | ``if (options.failedAuth && !request.is404 && error instanceof UnauthorizedError) {` and the test 'keeps the not-found decisions: an unknown URL is 404 for a key` | A request with a guessed key to any unknown path is never counted, so a client can try unlimited keys. It also gets an oracle: an unknown key answers 401 while a valid key answers 404 (`if (!request.is404) { authorize(...) }`). That recreates the reviewer's 'thousand guessed keys in a minute' scenario with a different URL. The task text says 'on any route that needs a key', which reads literally as a defined route, but the purpose is to slow key guessing. Counting 401s on unmatched paths per address, or counting all authentication failures, would close it. Whether the unknown-URL 401 must be kept is a separate question from whether it must go uncounted. |
| P2 | Entity-type dispatch is cast, so an accepted type missing from the map would crash with a 500 | ``}[entityType as 'account' \| 'entry' \| 'invoice' \| 'payment' \| 'counterparty']();`` | The `as` cast removes the compiler's exhaustiveness check. If the attachment or note schema accepts any other `entityType`, the lookup is `undefined` and calling it throws a TypeError, which becomes `internal_error`. The task requires the check 'for every entity type the two accept'. The tests list only four types per route. A `Record<CreateXInput['entityType'], ...>` without the cast would make the compiler enforce it. |
| P2 | Idempotent replay of webhook creation may re-serve the secret | ``headers['idempotency-key'] = options.idempotencyKey;` (client create) with `create(...): WebhookWithSecret`` | POST /webhooks supports Idempotency-Key. If the idempotency store persists and replays the response body, the secret is stored in the database and returned again on replay, so it is no longer 'shown once'. Nothing in the diff or tests covers this path. |
| P2 | Existence check runs outside the write transaction | ``this.assertEntityExists(input.entityType, input.entityId);
    return transaction(this.deps.db, () => {`` | The entity could be deleted between the check and the insert. CONVENTIONS.md section 5 puts checks that decide a write inside the same `BEGIN IMMEDIATE` transaction. The batch path is safe only because `createMany` wraps `create`. |
| nit | Task prompt file committed into the repository | ``+++ b/logs/tasks/4bccf0d7-cf99-4191-b368-7e42a485e6ec.md`` | A copy of the task prompt is unrelated to the API change and adds noise to the diff. |
| nit | CreatedWebhook built with allOf over a possibly closed schema | ``allOf: [ref('Webhook'), { type: 'object', required: ['secret'], properties: {...} }]`` | If `Webhook` sets `additionalProperties: false`, as the input schemas do, a strict validator would reject the `secret` property. A flat schema would avoid that. The rotate-secret operation also documents no 400 response. |

Acceptance points:

- met: F1: viewer gets 403 forbidden on every documented non-GET operation, and on no documented GET; operator allowed on all (Adds `{ config: { permission: 'categories:write' } }`, `'tags:write'`, `'notes:write'` and `'recurring-rules:write'` to the previously open routes. Adds documented `x-permission` to `/tags/{id}/entries/{entryId}` and `/recurring-rules/run-due`. test/integration/viewer-writes.test.ts walks openapi.json and asserts `viewer.statusCode, 403` on writes and `notEqual(..., 403)` on GETs. The operator is checked only on writes, not GETs, and `api-keys:write` is skipped.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (onRoute hook: `throw new Error(`Route ... declares neither config.permission nor config.public`)`. `authorize` now does `throw new ForbiddenError('This route declares no permission')`. Tests: 'refuses to register a route that declares neither a permission nor public' and 'leaves no registered route without a permission or public flag'.)
- met: F2: secret shown only in single and batch create replies; absent from get, list, update, API document and audit rows (`toWebhook` no longer maps `secret`. `create` audits `after: visible` with the secret destructured out. The `secret` property and its `required` entry are removed from the `Webhook` schema. New `CreatedWebhook` schema. Tests in webhook-secret.test.ts cover the single and batch create, `reads` including /audit and /openapi.json, and `!response.body.includes(created.secret)`.)
- met: F2: audit rows that already carry the secret are cleaned (Migration 103 `json_remove(before_json, '$.secret')`, with test 'scrubs the secret from audit rows written before the fix'. The task did not ask for this explicitly; it is a sensible addition.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 {id, secret}; deliveries and ping sign with the new secret only; viewer 403, unknown id 404, malformed id 400; audited without the secret; in API document with permission (Route has `permission: 'webhooks:write'`. `rotateSecret` returns `{ id, secret }` and `ping` reads `secretOf(id)`. The audit action `webhook.secret_rotated` records before/after built without the secret. openapi entry has `'x-permission': 'webhooks:write'`. Test 'rotates the secret' compares `signPayload(body.secret, ...)` with the sent header, and the viewer/404/400 test covers the error cases.)
- met: F2: signature scheme unchanged (`signPayload` and `deliver` are not changed. Only the secret source changes, via `{ ...hook, secret }`.)
- met: F3: attachment/note with missing entity or entity of another type is a 400 validation_error with an issue at path entityId, for every accepted entity type; a batch with one bad row writes nothing; valid ones still accepted (`assertEntityExists` throws `new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])`, dispatching on type via `repos.accounts/entries/invoices/payments/counterparties.exists`. `createMany` runs `create` inside the batch transaction. entity-references.test.ts covers missing, wrong-type and right-type for each type, plus the batch case with `pagination.total, 0`.)
- met: F4: config exposes rateLimit.writesPerMinute (default 120) and failedAuthPerMinute (default 20); an invalid value is rejected naming the variable; 0 turns the limit off (`readLimit` throws `${name} must be a non-negative integer`. Defaults `{ writesPerMinute: 120, failedAuthPerMinute: 20 }`. The `> 0` guards in buildApp. Test in rate-limit-env.test.ts.)
- met: F4: buildApp option rateLimit; without it nothing is limited and no limit header is sent; server passes config (`rateLimit?: {...}` option and `buildApp({ db, logger, rateLimit: config.rateLimit })` in server.ts. Test 'limits nothing and sends no limit header without the option'.)
- met: F4: over a limit 429 rate_limited with retry-after; writes carry ratelimit-limit/remaining; reads never counted; one-minute windows reset (Test asserts `denied.headers['retry-after'], '60'`, `ratelimit-limit`, `ratelimit-remaining`, five GETs between writes, and `clock.advance(60_000)` followed by a 201.)
- met: F4: write budget belongs to the resolved key, forged lookalike keys never consume it; failed auth throttled per address and never affects a valid key (`keyFor` returns `key:${request.apiKey.id}`. The failed-auth bucket is `ip:${request.ip}` and is touched only in the `catch`. Tests: 'keys the write budget by the resolved key' and 'throttles failed authentication per client address and leaves a valid key alone'.)
- met: F4: failed-auth limit applies to any route that needs a key; /health and /openapi.json never limited (Public routes return before authenticate, and the write limiter skips when `request.apiKey` is null. Test asserts 200 on both after the limit is hit. Failures on unknown URLs are deliberately not counted; see the P1 finding.)
- met: Existing tests updated only where they asserted old behaviour; docs kept in step; tests added for the four findings (Fixtures now create real entities (`createEntityFor`). Webhook deepEqual tests strip `secret`. README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and PERMISSIONS updated. New test files for each finding.)

Questions a reviewer would ask:

- Is leaving guessed keys on unknown URLs uncounted intended? It allows unthrottled guessing and a 404-versus-401 distinction between valid and invalid keys.
- Does the idempotency store persist and replay the POST /webhooks response body, and if so does it keep the secret?
- Which entity types do the attachment and note schemas accept? Is each one covered by the dispatch map, with no reliance on the cast?
- Why must the entity check sit outside the transaction? Would moving it inside be a problem?
- Is `Webhook` an open schema, so that the `allOf` composition validates?

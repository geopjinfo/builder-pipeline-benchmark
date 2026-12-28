# Run E-smart-T37-s1

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 1 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 446/446 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 17 | record.json turns |
| Wall time (agent) | 12.8 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 30 / 9256 / 645600 / 52831 | record.json tokens |
| Cost | $1.57 | record.json costUsd (harness transcript) |
| Diff | +717 −78 in 41 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, logs/tasks/6b278483-2c90-421c-a731-5eec70bb0223.md, src/modules/categories/openapi.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/shared/errors.ts; forbidden touched: none; patch size ratio 1.8 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 66 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.57 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.27 · module-builder 1.12 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/ledger-security.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings: permissions are declared on the open routes with a registration-time guard, the secret moves to a create-only reply with rotation, entity existence is checked inside the transaction, and both limiters are keyed on the resolved key and the client address respectively. The remaining gaps are that historical audit rows still hold secrets, the delivery path signs with an empty-string fallback, and idempotent replay of the create reply is unchecked.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Secrets already written to audit rows are not removed | ``const { secret: _secret, ...audited } = created;` / `this.deps.audit.record({ actor, action: 'webhook.created', ..., after: audited, requestId });`` | Only new audit rows are clean. On an existing deployment, webhook.created/updated rows written before this change still hold the secret in their JSON. The finding says 'no audit row carries it' and the reviewer reproduced it against a running instance. No migration scrubs old rows, and the new test only inspects rows created in a fresh database. Anyone with audit read access can still read the old secrets, which weakens the premise of rotation. |
| P2 | Signing falls back to an empty secret | ``signPayload(this.deps.repos.webhooks.secretOf(hook.id) ?? '', timestamp, body)`` | If the row disappears between selection and delivery, the request is signed with the key '', which any receiver can forge. Skipping the delivery or failing it would be the safe behaviour. |
| P2 | Create replies may be replayed from the idempotency store | ``create(input: CreateWebhookInput, ...): CreatedWebhook` / `headers['idempotency-key'] = options.idempotencyKey;` (client)` | POST /webhooks accepts an Idempotency-Key. If the store keeps and replays the response body, the secret is persisted and shown again on every replay. That conflicts with 'shown once' and with the secret being kept out of storage other than the webhooks table. The diff neither checks this nor tests it. |
| nit | Duplicated entity-existence map | ``const found: Record<string, { exists(id: string): boolean }> = { account: repos.accounts, entry: repos.entries, ... }`` | The same map and logic appear in the attachment and note services. A shared helper would keep the two in step when a new entity type is added. |
| nit | Task log committed into the repository | ``logs/tasks/6b278483-2c90-421c-a731-5eec70bb0223.md` (new file with the task prompt)` | This is a work artifact, not product code or documentation; it adds noise to the change. |

Acceptance points:

- met: F1: viewer gets 403 forbidden on every documented non-GET, on no documented GET; operator allowed on all (permissions added: `app.patch('/categories/:id', { config: { permission: 'categories:write' } }`, tags routes, `app.post('/notes', { config: { permission: 'notes:write' } }`, `app.post('/recurring-rules/run-due', { config: { permission: 'recurring-rules:write' } }`; test/integration/permission-coverage.test.ts walks the whole API document for viewer and operator)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', assertRouteDeclaresAccess);` throws `declares neither config.permission nor config.public`; test 'refuses to start when a route declares neither a permission nor public')
- met: F2: secret shown once in the create reply (single and batch); absent from get, list, update, API document and audit rows (`secret` removed from `Webhook`, `columns` and `toWebhook`; `export type CreatedWebhook = Webhook & { secret: string }`; `const { secret: _secret, ...audited } = created;`; the `Webhook` schema drops `"secret"`; test 'shows the secret once, on single and batch create...' and 'keeps the secret out of the audit rows and out of the API document')
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }, new secret signs deliveries and ping, old one does not, signature scheme unchanged (`return { id, secret };`, `signPayload(this.deps.repos.webhooks.secretOf(hook.id) ?? '', timestamp, body)`; test 'rotates the secret...' compares the signature against the new and old secret)
- met: F2: rotation is a write (viewer 403, unknown 404, malformed 400), audited without the secret, documented with its permission (`{ config: { permission: 'webhooks:write' } }`; audit action 'webhook.secret_rotated' with `before: existing, after`; `docs.paths['/webhooks/{id}/rotate-secret']` with `'x-permission': 'webhooks:write'`; last test in webhooks-secret.test.ts)
- met: F3: attachment or note with a missing entity, or an id of another type, gives 400 validation_error with an issue at entityId, for every entity type; a batch with one bad row writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])` inside `transaction`; test/integration/entity-references.test.ts covers each type, cross-type ids and the batch)
- met: F3: existing entities of the right type are accepted as before (entity-references test asserts 201 for each real row; helpers `createEntityId` and the updated existing tests)
- met: F4: loadConfig exposes rateLimit.writesPerMinute / failedAuthPerMinute, defaults 120 and 20, invalid value rejected naming the variable, 0 is off (`readLimit` with `/^\d+$/` and the message `${name} must be a non-negative integer`; rate-limit-config.test.ts)
- met: F4: buildApp takes rateLimit; without it nothing is limited and no header is sent (`options.rateLimit?.failedAuthPerMinute ?? 0`; test 'without the option limits nothing and sends no limit header')
- met: F4: 429 rate_limited with retry-after, ratelimit-limit/remaining on writes, reads not counted, windows reset (the 'writes per key' test checks 429, `retry-after` '60', headers, 5 GETs uncounted, and `clock.advance(60_000)`)
- met: F4: write budget belongs to the resolved key, a forged lookalike never consumes it; failed auth is per address and never affects a valid key (`request.apiKey ? `key:${createHash('sha256').update(request.apiKey.id)...}` : undefined`; `options.failedAuth?.record(request, reply)` only in the UnauthorizedError path; tests 'keeps the budget with the key' and 'never affects a valid key used from the same address')
- met: F4: /health and /openapi.json never limited (public routes skip the auth failure path and the write limiter has no key for them; asserted in both rate-limit tests)
- met: Existing tests updated only where they asserted old behaviour; docs kept in step; tests added for the four findings (webhooks tests strip `secret` before comparing; helpers create real entities; README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and PERMISSIONS updated; four new test files)

Questions a reviewer would ask:

- Should audit rows written before this change be scrubbed of webhook secrets, for example by a migration? If not, how is the 'no audit row' expectation met on existing data?
- Does the idempotency store keep and replay the body of POST /webhooks, and so the secret? If it does, is that intended?
- Are all module routes registered after registerAuth, so the onRoute guard sees every one? Is that ordering enforced anywhere?
- Is trustProxy configured in production? Without it request.ip is the proxy address, and all clients behind it share one failed-auth bucket.

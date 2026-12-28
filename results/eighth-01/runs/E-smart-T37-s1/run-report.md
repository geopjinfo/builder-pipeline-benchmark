# Run E-smart-T37-s1

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 1 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 441/441 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 14 | record.json turns |
| Wall time (agent) | 13.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 26 / 7182 / 476237 / 39510 | record.json tokens |
| Cost | $1.41 | record.json costUsd (harness transcript) |
| Diff | +638 −72 in 31 files | record.json diff |
| Scope | superset; extra files: logs/tasks/77b73180-dd82-4229-aa89-73b53c4b0adf.md, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: none; patch size ratio 1.61 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 60 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour; the list is the plan, no planner | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.41 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.20 · module-builder 1.09 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/api-security.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with direct, well-targeted code: the missing permissions are added and a startup guard enforces them, the secret is split into a separate type that only the create and rotate replies carry, entity existence is checked inside the transaction, and rate limiting is keyed on the validated key id and the client address. The remaining issues are minor: a test hook that seeds rows with raw SQL, an operator check that skips api-keys:write against the task wording, an untested payment attachment path, and open questions about idempotency replay, migration ordering and proxy handling.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Test app seeds database rows from a request hook | `app.addHook('onRequest', async (request) => {
    if (request.method === 'POST' && /^\/(notes\|attachments)(\/\|\?\|$)/.test(request.url)) {
      seedFixtureEn` | The first POST to /notes or /attachments silently inserts an account and an entry with raw SQL against column names. This couples every test to the table layout. It also changes row counts (accounts, entries) in any test that posts a note first and counts afterwards. Fixtures should create their entities explicitly, as the updated attachments test already does with createInvoice. |
| P2 | Operator-allowed check skips api-keys:write without explanation | `if (method === 'GET' \|\| permission === 'api-keys:write') continue;` | The task says an operator is allowed on every documented write. The test excludes one permission, which implies the operator is refused there, and nothing says whether that is intended. Either the role matrix contradicts the task or the test is weaker than the requirement. |
| P2 | Positive path for payment attachments is not tested | `for (const entityType of ['entry', 'invoice', 'counterparty']) {
      assert.equal((await post('/attachments', sampleAttachment({ entityType, entityId: ids[ent` | 'payment' is a supported attachment type and its exists check is hand-written. It is refused in the negative cases but never shown to be accepted for a real payment. |
| nit | Task log file committed | `diff --git a/logs/tasks/77b73180-dd82-4229-aa89-73b53c4b0adf.md b/logs/tasks/77b73180-dd82-4229-aa89-73b53c4b0adf.md
new file mode 100644` | A copy of the task prompt, including a tooling instruction ('Use the build-module-pipeline skill'), has been added to the repository. It is not part of the change. |
| nit | Formatting and unused names | `const exists: Record<CreateAttachmentInput['entityType'], (id: string) => boolean> = {
    entry: (id) => repos.entries.exists(id),` | The object body is not indented, in both services. `_secret` and `_shownOnce` are destructured only to be dropped, which a lint rule may flag. |

Acceptance points:

- met: F1: a viewer is refused with 403 forbidden on every documented non-GET operation and on no documented read (Permission added to the unprotected routes, e.g. `app.patch('/categories/:id', { config: { permission: 'categories:write' } }`, the same for tags, notes, notes/batch and `/recurring-rules/run-due`. Test: 'refuses a viewer on every documented write and no read...')
- NOT met: F1: an operator is allowed on all documented writes (The author's own test skips part of the set: `if (method === 'GET' || permission === 'api-keys:write') continue;`. This suggests an operator is refused on api-keys writes, and the skip is not explained.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', ...)` throws `declares neither config.permission nor config.public`, and `authorize` now throws `ForbiddenError` when the permission is undefined. Test: `assert.throws(() => app.post('/accidentally-open', ...), /neither config.permission nor config.public/)`)
- met: F2: the secret is shown once, in single and batch create replies (`create(...): WebhookWithSecret`, `createMany(...): WebhookWithSecret[]`; test 'shows the secret in the create replies only')
- met: F2: no read, list or update reply, API document or audit row carries the secret (`secret` removed from `Webhook`, `toWebhook` and the OpenAPI `Webhook` schema; `const { secret: _secret, ...audited } = created;` before the audit; migration 103 `json_remove(after_json, '$.secret')` scrubs old rows. Tests: 'keeps the secret out of the API document and out of audit rows', 'removes the secret from audit rows written before the change')
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }; later deliveries and the ping are signed with the new secret and the old one no longer signs; signature scheme unchanged (`rotateSecret` in the repository and service; `ping` and `activeFor` use the `WithSecret` reads; `deliver` is unchanged apart from its type. Test 'rotates the secret...' compares the HMACs)
- met: F2: the rotation is a write: viewer 403, unknown id 404, malformed id 400, audited without the secret, documented with its permission (Route has `permission: 'webhooks:write'`; the audit row is `webhook.secret_rotated` with before/after built from the secret-free `get`; OpenAPI entry has `'x-permission': 'webhooks:write'`. Test 'treats the rotation as a write...')
- met: F3: creating an attachment or note for a missing entity or an id of another type is a 400 validation_error with an issue at entityId, for every entity type; a batch with one bad row writes nothing (`requireEntity` inside `transaction`, with a `Record<EntityType, ...>` that is checked exhaustively at compile time; `throw new ValidationError('Invalid note', [{ path: 'entityId', ... }])`. Test 'refuses a missing entity... for every type' and 'writes nothing when one row of a batch is refused')
- met: F4: loadConfig exposes rateLimit.writesPerMinute and failedAuthPerMinute; a non-integer is rejected with an error naming the variable; 0 turns the limit off (`readStrictInteger` throws `${name} must be a non-negative integer`; `> 0` guards in buildApp. Test 'reads the limits from the environment...' covers '-1', 'abc', '1.5', '12abc')
- met: F4: buildApp takes rateLimit; without it nothing is limited and no limit header is sent (`options.rateLimit?.writesPerMinute ?? 0`; test asserts `response.headers['ratelimit-limit'], undefined` and 30 unauthenticated 401s with no 429)
- met: F4: over a limit the answer is 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads are not counted; one-minute windows reset (Tests assert `ratelimit-limit` '2' and `ratelimit-remaining` '1', 429 `rate_limited`, `retry-after >= 1`, 5 GETs while limited, and `clock.advance(60_000)` followed by a 201)
- met: F4: the write budget belongs to the key and not to the presented bytes; failed authentication is throttled per address and never affects a valid key (`return request.apiKey ? \`key:${request.apiKey.id}\` : \`ip:${request.ip}\`;` and `failedAuth?.take(\`ip:${request.ip}\`)` only in the catch branch. Tests: look-alike key `forged${secret.slice(-12)}`; valid key still returns 201 and 200 after the address is throttled)
- met: F4: GET /health and GET /openapi.json are never limited (Public routes return before the failed-auth path; they stay in the write limiter's `exempt` list; test issues 5 GETs of each while limited)
- met: Existing tests updated where they asserted the old behaviour, documentation in step, tests added for all four findings (Edits to webhooks.test, client/webhooks.test and attachments.test; README, CONVENTIONS, ERROR_CODES and PERMISSIONS updated; new test/api/security.test.ts)

Questions a reviewer would ask:

- Does the idempotency store persist and replay the response of POST /webhooks when an Idempotency-Key is used? If so, the secret is stored in that table and shown again on replay, which would break 'shown once'.
- Migration 103 is added after migrations with other versions. Does runMigrations apply a lower version to a database whose recorded versions are already higher? Is 103 free of collisions with the other module migrations?
- Is trustProxy configured? failedAuth is keyed on request.ip, so behind a proxy without it every client shares one budget. If it is trusted too broadly, the header can be forged to dodge the limit.
- Is the operator really meant to be refused on api-keys:write, given the task says an operator is allowed on all documented writes?
- Should the OpenAPI document list 429 and the ratelimit headers, and 400 and 403 on rotate-secret? Other operations are documented in that style.

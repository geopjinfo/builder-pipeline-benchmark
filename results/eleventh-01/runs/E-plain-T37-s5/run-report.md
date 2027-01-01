# Run E-plain-T37-s5

Arm E-plain (builder-pipeline-plain) · task T37 (security-audit) · seed 5 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 0 | grader.json solved |
| Hidden tests | 21/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 469/469 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 42 | record.json turns |
| Wall time (agent) | 9.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 82 / 48610 / 4639221 / 157916 | record.json tokens |
| Cost | $1.58 | record.json costUsd (harness transcript) |
| Diff | +760 −233 in 42 files | record.json diff |
| Scope | superset; extra files: src/cli/commands/webhooks.ts, src/modules/categories/openapi.ts, src/modules/entity-ref.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: none; patch size ratio 2.25 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/rate-limit.test.ts (3 to 8 tests); test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 8 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 18 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 6 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 41 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.58 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.33 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/shared/shared.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 0 | record.json agentCommits |

## Hidden tests by name

- pass refuses a viewer on category updates and deletes, and lets an operator through
- pass refuses a viewer on every tag write, including attach and detach
- pass refuses a viewer on note creation and the note batch
- pass refuses a viewer on run-due and lets an operator run it
- FAIL refuses a viewer on every documented write operation and refuses no documented read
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

Summary: The change closes all four findings: it adds permissions and a registration-time guard, takes the secret out of the read model and adds rotation, checks entity references inside the transaction, and wires two per-key and per-address limiters into the auth hook, with matching tests and docs. I found no defect that breaks the task; the open items are the document-driven test skipping operations without `x-permission`, a possible second place the secret is kept (the idempotency store), and an unexplained hidden-test failure.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | The documented-write check silently skips operations that carry no x-permission | `if (operation['x-permission'] === undefined) continue;` | The diff adds `'x-permission'` to the categories, notes and tags documents. It does not show one for tag attach/detach or `run-due`; these may already have it, since the diff shows only changed lines. A documented write without the field passes the test without being probed. The task says every non-GET operation in the API document must be refused for a viewer. The body-less test covers some of these, but only from a hand-written list, not from the document. |
| P2 | Write budget is spent before body validation, and 403s are not counted | `authorize(key, request.routeOptions.config.permission);
    if (options.limits?.writes && isWriteMethod(request.method)) {
      enforce(options.limits.writes, ` | A viewer's refused writes use no budget, while malformed writes from a permitted key do. That is defensible, but the task does not say which rule applies, and the diff has no test pinning either one. |
| P2 | The create reply may be kept by other stores, so the secret may be shown more than once | `create(input: CreateWebhookInput, options: CreateWebhookOptions = {}): Promise<WebhookWithSecret> {
    const headers: Record<string, string> = {};
    if (opti` | The client can send an Idempotency-Key on `POST /webhooks`. If the idempotency store saves and replays the reply body, the plaintext secret is stored and shown again on replay. The diff does not show whether the idempotency store or the event outbox ever holds the webhook reply, and no test checks it. |
| nit | x-permission lines added with the wrong indentation | `        tags: ['categories'],
      'x-permission': 'categories:write',` | The inserted lines sit two spaces left of their neighbours in the categories, notes and tags documents. Behaviour is unaffected. |
| nit | Secret format changed without being asked | `secret: newSecret(),` | The secret changes from a 32-character hex UUID to 48 hex characters from `randomBytes(24)`. That fits the 64-character schema maximum, but the task said to keep the signature scheme as it is. |

Acceptance points:

- met: F1: viewer refused with 403 forbidden on every documented non-GET operation; no documented read refused; operator allowed (Permissions added: `app.patch('/categories/:id', { config: { permission: 'categories:write' } }`, notes `POST /notes` and `/notes/batch`, tags create, batch, patch, delete, attach and detach, and `POST /recurring-rules/run-due` with 'recurring-rules:write'. The test 'refuses a viewer on every documented write and on no documented read...' walks the API document, and a second test covers body-less writes.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', requireDeclaredPermission)` throws at registration. `authorize` now does `throw new ForbiddenError('This route declares no permission')`. Tests: 'leaves no route open to every authenticated key', 'refuses to register a route that declares neither...'.)
- met: F2: secret shown only in single and batch create replies; absent from get, list, update, the API document and audit rows (`Webhook` no longer has `secret`; `WebhookWithSecret` is returned only by `create` and `createMany`. The create audit row uses `after: withoutSecret(created)`. The schema is split into `Webhook` and `CreatedWebhook`. Test 'is absent from get, list and update, and from the audit rows of the webhook'.)
- met: F2: POST /webhooks/:id/rotate-secret returns 200 { id, secret }; new secret signs deliveries and ping, old one no longer does; viewer 403, unknown id 404, malformed id 400, audited without the secret, documented with its permission (Route with 'webhooks:write'. `rotateSecret` runs `this.get(id)` first, which gives the 404. The audit call is `before: existing, after: updated`, both secret-free. `ping` uses `findWithSecret`, and `activeFor` returns `WebhookWithSecret`. The API document entry has `'x-permission': 'webhooks:write'`. Tests: 'is replaced by rotate-secret...' and 'is a write: refused for a viewer...'.)
- met: F2: audit rows that already hold a secret are cleaned (`scrubAuditSecretsMigration` runs `json_remove(before_json, '$.secret')` and the same for `after_json` on `entity_type = 'webhook'`. Test 'is scrubbed from audit rows written before...'. The task did not ask for this.)
- met: F3: an attachment or note whose entity is missing or of another type is refused with 400 validation_error and an issue at path entityId, for every accepted type; a batch with one bad row writes nothing (`assertEntityExists` throws `new ValidationError('Invalid entity reference', [{ path: 'entityId', ... }])`. It is called inside `transaction(...)` in both `create` methods. test/modules/entity-refs.test.ts covers missing, wrong-type and batch cases for both resources.)
- met: F4: config reads RATE_LIMIT_WRITES_PER_MINUTE (120) and RATE_LIMIT_FAILED_AUTH_PER_MINUTE (20) as rateLimit.*; a non-integer is rejected with the variable name; 0 turns the limit off (`readLimit` throws `${name} must be a non-negative integer`. `minuteLimiter` returns `limit > 0 ? ... : undefined`. The shared.test config test covers 'abc', '-1', '1.5', '12abc' and '1e3'.)
- met: F4: buildApp takes rateLimit; without it nothing is limited and no header is sent (`createRateLimits(clock, options.rateLimit)` uses `settings?.writesPerMinute ?? 0`. Test 'limits nothing and sends no header without the option, and a 0 turns one limit off'.)
- met: F4: 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads are not counted; one-minute windows reset (`enforce` sets both ratelimit headers on writes and `retry-after` on refusal. The limiter is only consulted under `isWriteMethod(request.method)`. The test advances the clock by `60_000` and the budget resets.)
- met: F4: write budget keyed by the key, not the presented bytes; failed authentication throttled per address and never touches a valid key; health and openapi never limited (`enforce(options.limits.writes, key.id, ...)` and `enforce(options.limits.failedAuth, request.ip, ...)`. Public routes return before authentication. Tests: 'never lets a forged key that resembles a real one spend the real key budget', 'throttles failed authentications per address and leaves a valid key alone', 'never limits health and the API document'.)
- met: Existing tests kept or updated, documentation in step, tests added for the four findings (Test helpers now create real entities (`createEntityOf`, `entityRef`). The permissions test replaces the list of known open routes with `assert.deepEqual(openRoutes(), [])`. README, CONVENTIONS, ERROR_CODES and PERMISSIONS are updated. New tests are in webhooks, entity-refs, rate-limit, permissions and shared.)

Questions a reviewer would ask:

- One of the 22 hidden tests failed. The diff and the hidden test results do not show which one, and I cannot attribute it to a specific line. Which assertion failed?
- Does the idempotency store or the event outbox keep the `POST /webhooks` reply or payload? If it does, is the secret in it?
- Do tag attach/detach and `run-due` carry `x-permission` in the API document? If they do not, should the document-driven test fail on a missing field instead of skipping it?
- Should a refused (403) or invalid write use up the write budget? What is the intended rule?
- Why is version 103 safe for the scrub migration? Does it clash with any existing migration version?

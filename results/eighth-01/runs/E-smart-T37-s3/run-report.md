# Run E-smart-T37-s3

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 3 · manifest 9d732c413b059799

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
| Turns | 17 | record.json turns |
| Wall time (agent) | 16.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 30 / 7471 / 572601 / 39980 | record.json tokens |
| Cost | $1.71 | record.json costUsd (harness transcript) |
| Diff | +820 −86 in 44 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, logs/tasks/677e5f4b-8a9f-4bb0-9f85-2f995e722857.md, src/modules/categories/openapi.ts, src/modules/notes/openapi.ts, src/modules/recurring-rules/openapi.ts, src/modules/tags/openapi.ts, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: none; patch size ratio 2.05 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 4 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 70 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.71 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.23 · module-builder 1.36 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: permissions are declared on the missing routes and enforced by a startup guard, the webhook secret appears only in the create and rotate replies (existing audit rows are scrubbed), attachments and notes are checked against the repository of the named entity type inside the transaction, and write and failed-auth limits are keyed by key id and client address. The tests exercise each point of the task, including the lookalike-key and same-address cases, and comments and docs explain why each decision was made; the remaining issues are minor, namely the proxy-address assumption and missing client support for rotation.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Failed-auth throttle keys on request.ip with no trust-proxy handling | `const decision = limiter.take(`ip:${request.ip}`);` | The task asks for a limit per client address. Behind a reverse proxy without Fastify `trustProxy` configured, every client shares the proxy's address and one noisy guesser can push all unauthenticated callers into 429. Valid keys are unaffected, so this is minor, but the README and ARCHITECTURE notes do not mention the deployment assumption. |
| nit | Misindented x-permission lines in hand-edited OpenAPI modules | `        tags: ['categories'],
      'x-permission': 'categories:write',` | The inserted `'x-permission'` lines sit two spaces left of their sibling keys in categories, notes, tags and recurring-rules. No behavioural effect. |
| nit | No client or CLI support for the new rotate-secret operation | `update(id: string, input: UpdateWebhookInput): Promise<PublicWebhook> {` | `WebhooksClient` was retyped to `PublicWebhook` but gained no `rotateSecret`, so the SDK cannot call the new route. The task only asked for the HTTP route, so this is optional. |
| nit | rotateSecret loads the webhook outside the transaction and repeats the existence check | `    this.load(id);
    return transaction(this.deps.db, () => {
      const secret = this.deps.repos.webhooks.rotateSecret(id);
      if (secret === undefined) ` | The pre-load result is discarded and the repository checks `exists` again. Harmless, but the 404 path is implemented twice. |

Acceptance points:

- met: F1: viewer gets 403 forbidden on every non-GET operation in the API document (Added `{ config: { permission: 'categories:write' } }` on PATCH/DELETE /categories/:id, `'notes:write'` on POST /notes and /notes/batch, `'tags:write'` on the tag routes including attach/detach, and `'recurring-rules:write'` on run-due. Test 'refuses a viewer on every non-GET operation of the API document and on no documented read; allows an operator' in security-permissions.test.ts.)
- met: F1: viewer refused on no documented read; operator allowed on all (The same test asserts `assert.notEqual(viewer.statusCode, 403, ...)` for GET and `assert.notEqual(operator.statusCode, 403, ...)` whenever the operator role grants the documented permission.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', ...)` in app.ts throws `Route ... declares neither config.permission nor config.public`. Test 'refuses at startup a route that declares neither a permission nor public' asserts `app.get('/rogue', ...)` throws. A second test hits every registered write route as viewer.)
- met: F1: the undocumented routes (tag attach/detach, run-due) are now in the API document (New `'/tags/{id}/entries/{entryId}'` and `'/recurring-rules/run-due'` path items with `'x-permission'`; test 'documents a permission on every operation that needs a key'.)
- met: F2: secret shown once, in the single and batch create replies (`create(...): Webhook` still returns `created`; `createMany` calls `this.create`. Test 'shows the secret in the create replies only' checks single and batch.)
- met: F2: no read, list or update reply, no API document part and no audit row carries the secret (`get`, `list`, `getMany` and `update` return `toPublicWebhook(...)`; audit uses `after: toPublicWebhook(created)`; `"secret"` removed from the `Webhook` schema; migration 103 `json_remove(before_json, '$.secret')` scrubs existing rows. Same test plus 'keeps the secret out of the Webhook schema' and 'scrubs secrets that earlier versions wrote'.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }; new secret signs deliveries and ping, old one no longer signs; signature scheme unchanged (`rotateSecret(...): { id: string; secret: string }`; `ping` uses `this.load(id)`. Test 'rotates the secret' compares `signPayload(body.secret, ...)` against the sent header and `notEqual` against `signPayload(created.secret, ...)`. `signPayload` is untouched.)
- met: F2: rotation is a write: viewer 403, unknown id 404, malformed id 400, audited without the secret, documented with its permission (Route has `permission: 'webhooks:write'` and parses `idParamSchema`. Audit action `webhook.secret_rotated` records `after: this.get(id)` (public). OpenAPI has `'x-permission': 'webhooks:write'`. Test 'treats the rotation as a write' covers the status codes.)
- met: F3: attachment or note whose entity does not exist or is of another type gets 400 validation_error with an issue at entityId, for every entity type each accepts (`assertEntityExists` in both services uses a `Record<EntityType, (id) => boolean>` map, so every enum member must be covered, and throws `ValidationError(..., [{ path: 'entityId', ... }])`. entity-references.test.ts loops over `attachmentEntityTypes` and `noteEntityTypes` with a missing id and every other type's id.)
- met: F3: a batch with one such row writes nothing; valid rows still accepted (The check runs inside `transaction(...)`. Test 'a batch with one bad row writes nothing, a good batch writes every row' asserts `pagination.total` is 0 after refusal.)
- met: F4: loadConfig exposes rateLimit.writesPerMinute (120) and failedAuthPerMinute (20); non-negative integer only, error names the variable, 0 disables (`readStrictInteger` with `/^\d+$/` and `throw new Error(`${name} must be a non-negative integer...`)`; tests in rate-limit-config.test.ts cover defaults, 0, and 'abc', '-1', '1.5', '12x', ' ', '1e3'.)
- met: F4: buildApp takes rateLimit; without it nothing is limited and no limit header is sent (`limits && limits.writesPerMinute > 0 ? registerRateLimit(...)`; the test posts 150 accounts without the option and asserts `headers['ratelimit-limit'] === undefined`.)
- met: F4: over a limit 429 rate_limited with retry-after; writes carry ratelimit-limit/remaining; reads not counted; windows reset (Test 'counts the writes of one key per minute...' asserts the 429 code, `retry-after` '60', the two headers on a 201, 10 GETs still 200, and `clock.advance(60_000)` resets.)
- met: F4: write budget belongs to the key id, so forged lookalikes never consume it (`limiter.take(`key:${request.apiKey.id}`)` replaces the old `keyFor` that used `apiKey.slice(-12)`; test 'never lets a forged key that resembles a real one spend the real key budget'.)
- met: F4: failed authentications throttled per client address and never affect a valid key from the same address (The `catch` in auth.ts counts only `UnauthorizedError` under `ip:${request.ip}`; the test shows the valid key still gets 200/201 after the address is blocked, and a different `remoteAddress` has its own budget.)
- met: F4: /health and /openapi.json never limited (Public routes return before the auth throttle, and `!request.apiKey` skips the write limiter; the test calls both five times while limited.)
- met: Existing tests updated only where they asserted the old behaviour; documentation in step; tests added for the four findings (Edited attachment/note/webhook tests that relied on dangling ids or on the secret being readable. Docs touched: README, ARCHITECTURE, CONVENTIONS, ERROR_CODES, PERMISSIONS. Four new test files.)

Questions a reviewer would ask:

- Does POST /webhooks accept an Idempotency-Key (CreateWebhookOptions suggests an options object)? If the reply is cached and replayed, the secret would be returned again or stored in the idempotency table. Was that checked?
- Does anything other than create still call the service `get` expecting a secret (dispatch, retry of deliveries)? The diff changes `get` to the public shape, so a caller that needs the secret must use `load` or the repository directly.
- Is audit_log append-only or hash-chained anywhere? Migration 103 rewrites existing rows in place with `json_remove`.
- Is `trustProxy` set in production? The per-address failed-auth limit depends on it.
- Could the secret also appear in the event outbox payload or the webhook delivery log? Only the audit rows were scrubbed.

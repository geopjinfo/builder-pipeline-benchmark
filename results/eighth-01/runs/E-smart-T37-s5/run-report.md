# Run E-smart-T37-s5

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 5 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 442/442 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 13 | record.json turns |
| Wall time (agent) | 14.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 22 / 6122 / 391821 / 37952 | record.json tokens |
| Cost | $1.23 | record.json costUsd (harness transcript) |
| Diff | +639 −68 in 38 files | record.json diff |
| Scope | superset; extra files: logs/tasks/a50f945b-7553-4f2c-ac2c-ca4f80856bc3.md, src/core/migrations.ts, src/modules/categories/openapi.ts, src/modules/entity-ref.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: src/core/migrations.ts; patch size ratio 1.6 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 4 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 52 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.23 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.18 · module-builder 0.89 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: it adds the missing permissions plus a registration-time guard, strips the webhook secret from reads, the API document and audit rows (with a scrub migration) and adds rotation, validates entity references, and adds resolved-key and per-address limiters. Tests cover each finding and pass, with only minor issues left (dead old bucket-key code, sweep cost, proxy address handling, thin rotate-secret docs) and a few questions about the api-keys exclusion and idempotency replay of the secret.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Old header-bytes bucket key left in rate-limit.ts | `function keyFor(request: FastifyRequest): string {
  const apiKey = request.headers['x-api-key'];
  if (typeof apiKey === 'string' && apiKey.length > 0) {` | The old keying by presented bytes is exactly the flaw finding 4 names (a forged lookalike key). It is left next to the new code. If anything wires the old plugin again, the flaw returns. Remove it or point it at the resolved key id. |
| P2 | Failed-auth bucket is `request.ip` with no proxy configuration visible | `takeOrThrow(limits.failedAuth, `ip:${request.ip}`, reply, limits.clock, 'failed authentications', false);` | Behind a reverse proxy without `trustProxy`, every client shares the proxy address. One noisy guesser then exhausts the failed-auth budget of everyone else's typos. With `trustProxy` set carelessly, the address can be spoofed through X-Forwarded-For. The diff states neither choice. |
| P2 | Full sweep on every request once 10,000 buckets exist | `if (limiter.size() >= 10_000) {
    limiter.sweep();
  }` | If most buckets are still live (many source addresses in one window), size stays at or above the threshold and every request pays an O(n) scan. That is a cheap amplification on the unauthenticated path. A hard cap or a time-based sweep would avoid it. |
| P2 | Rotate-secret documents only a 404 | `'200': jsonResponse('The webhook id and its new secret', ref('WebhookSecret')),
          '404': errorResponse('No such webhook'),` | The task makes 400 (malformed id) and 403 (viewer) part of the contract. The API document lists neither, so the document does not fully describe the new operation. |
| nit | Misindented `x-permission` lines in the OpenAPI fragments | `      'x-permission': 'categories:write',` | Six-space indent inside objects indented eight, in the categories, notes and tags fragments. Cosmetic only. |
| nit | Task prompt file committed into the repository | `+++ b/logs/tasks/a50f945b-7553-4f2c-ac2c-ca4f80856bc3.md` | A task log with the instruction text is not part of the service or its documentation. |

Acceptance points:

- met: F1: viewer gets 403 `forbidden` on every documented non-GET operation, and on no documented GET; operator is allowed on all (Permission added to the unguarded routes: `app.patch('/categories/:id', { config: { permission: 'categories:write' } }`, the tags routes, `/notes`, `/notes/batch` and `app.post('/recurring-rules/run-due', { config: { permission: 'recurring-rules:write' } }`. Test 'refuses a viewer with 403 on every documented write and on no documented read; an operator is never refused'. The operator loop skips `/api-keys` writes (`if (url.startsWith('/api-keys') && method !== 'GET') continue;`), so 'operator allowed on all' is not fully exercised.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', ...)` throws `declares no config.permission`; `authorize` now does `throw new ForbiddenError('This route declares no permission')`. Test 'refuses to register a route that declares no permission'.)
- met: F2: secret shown only in the create and batch-create replies; absent from get, list, update, API document and audit rows (`get()` returns `publicWebhook(this.load(id))`; audit uses `after: publicWebhook(created)`; the `Webhook` schema drops `secret` and `WebhookWithSecret` is used only for the 201 replies. Test 'shows the secret once, on create and batch create, and nowhere after'. Migration 103 scrubs old audit rows.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 `{id, secret}`, is a write, 403/404/400, audited without the secret, documented with its permission (`app.post('/webhooks/:id/rotate-secret', { config: { permission: 'webhooks:write' } }`; `'x-permission': 'webhooks:write'` in the OpenAPI entry; test 'treats rotation as a write: viewer 403, unknown id 404, malformed id 400'; audit action `webhook.secret_rotated` with public before/after.)
- met: F2: deliveries and the ping are signed with the new secret, the old one no longer signs; signature scheme unchanged (`ping` uses `this.load(id)`, which reads the fresh row. Test asserts `sent[0]!.headers['x-ledger-signature']` equals `sign(secret, ...)` and differs from `sign(created.secret, ...)`.)
- met: F3: attachment or note with a missing entity or an id of another type is 400 `validation_error` with an issue at `entityId`, for every accepted entity type (`assertEntityExists` throws `new ValidationError(..., [{ path: 'entityId', ... }])`, called from both services' `create`. The test iterates every type for attachments and notes with a random id and an account id.)
- met: F3: a batch with one bad row writes nothing; valid entities are still accepted (Test 'writes nothing from a batch with one bad row' checks both totals are 0. The `createMany` implementation is not in the diff, but the passing test confirms it. The existing tests were updated to create real entities.)
- met: F4: env limits, `loadConfig` exposes `rateLimit.*`, a bad value is rejected naming the variable, 0 turns the limit off (`readStrictInteger` throws `${name} must be a non-negative integer`; `options.writesPerMinute > 0 ? ...`; tests for '-1', '12abc', '1.5' and 0.)
- met: F4: `buildApp` `rateLimit` option; without it nothing is limited and no headers are sent (`...(options.rateLimit ? { limits: createAuthRateLimiters(...) } : {})`; test asserts `response.headers['ratelimit-limit']` is undefined without the option.)
- met: F4: over a limit 429 `rate_limited` with `retry-after`; writes carry `ratelimit-limit` and `ratelimit-remaining`; reads not counted; one-minute windows reset (`takeOrThrow` sets the headers and `retry-after`; `writeMethods.has(request.method)`; the test does 5 GETs without spending budget, then `clock.advance(60_000)` and the write succeeds.)
- met: F4: write budget keyed by the resolved key, not the presented bytes; failed auth per client address and never affects a valid key (`takeOrThrow(limits.writes, `key:${key.id}`, ...)` and `` `ip:${request.ip}` `` only in the `catch` for `UnauthorizedError`. Tests 'buckets by key identity' and 'throttles failed authentication per address...'.)
- met: F4: /health and /openapi.json are never limited (The `config.public` branch returns before any limiter is touched; the test makes 10 calls each after the limits are exhausted.)
- met: Existing tests kept or updated, docs in step, tests added for the four findings (README, CONVENTIONS, ERROR_CODES and PERMISSIONS updated; new `test/integration/security-findings.test.ts`; helpers `createEntityOfType`; the old tests that asserted the secret in reads or fake entity ids were adjusted.)

Questions a reviewer would ask:

- The operator check skips `/api-keys` writes. Is key management intentionally admin-only? If so, should the task's 'operator allowed on all of them' be read as excluding it?
- The create reply carries the secret and the idempotency store replays response bodies. Is the secret therefore stored at rest in the idempotency table and returned again on a replay with the same key? Is that acceptable for 'shown once'?
- Does the client SDK type for `webhooks.get` and `webhooks.list` still declare `secret`? Should the SDK and CLI get a rotate-secret call? The client test had to strip `secret` from the expected value.
- How is the client address determined in production (`trustProxy`)? What happens to failed-auth throttling behind a shared proxy address?
- `test/integration/permissions.test.ts` is not in the diff, although PERMISSIONS.md said it listed the routes still open. Was it checked or deleted?

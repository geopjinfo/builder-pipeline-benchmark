# Run B-T37-s2

Arm B (plain) · task T37 (security-audit) · seed 2 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 0 | grader.json solved |
| Hidden tests | 21/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 440/440 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 42 | record.json turns |
| Wall time (agent) | 7.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 84 / 36468 / 3372353 / 112016 | record.json tokens |
| Cost | $1.15 | record.json costUsd (harness transcript) |
| Diff | +619 −160 in 44 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/cli/commands/webhooks.ts, src/core/audit.ts, src/core/migrations.ts, src/modules/categories/openapi.ts, src/modules/entity-refs.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/shared/errors.ts; forbidden touched: src/core/migrations.ts; patch size ratio 1.77 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/rate-limit.test.ts (3 to 6 tests); test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 4 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 6 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 41 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.15 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.97 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/shared/shared.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close the four security review findings: viewer writes, webhook secrets, entity checks, rate limits | record.json agentCommits |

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

Summary: The change closes all four findings as specified: permissions are declared on the open routes and enforced by a registration-time guard, secrets are split out of `Webhook` with a scrub migration and a rotate endpoint, entity existence is checked in the transaction, and the limits are keyed on key id and address. The remaining concerns are secrets persisting in the idempotency store, deployment assumptions for the per-address bucket, and one unexplained failing hidden test plus a test-only `onRoute` option whose source is not visible.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Idempotent replay of webhook creation may re-serve the secret from storage | **unanchored** | `POST /webhooks` accepts an `Idempotency-Key` (client `create` sets the header). If the idempotency store persists the response body, the signing secret is now held in a second table and returned again on replay. That cuts against 'shown once'. The diff neither checks nor tests this. |
| P2 | Failed-auth bucket keyed on `request.ip` with no proxy-trust handling shown | `this.refuse(reply, this.failedAuth.take(request.ip), 'failed authentication attempts');` | Behind a reverse proxy without `trustProxy`, all clients share one address. A few bad requests then exhaust the 20/min budget for everyone's failed-auth responses, and a client doing legitimate retries gets 429 instead of 401. Valid keys are unaffected, which is the stated requirement, but the deployment assumption is not documented. |
| P2 | Rotation checks existence outside the transaction | `const existing = this.get(id);
    return transaction(this.deps.db, () => {
      const secret = this.deps.repos.webhooks.rotateSecret(id);` | The `get` runs before the transaction. A delete in between is caught by the `undefined` branch, so behaviour is correct, but the existing row is read outside the transaction that writes the audit row. This is the same pattern as `update` and `delete` in this service, so it is minor. |
| nit | Hand edit of a generated OpenAPI fragment, and the rotate operation documents no 400/403 | `const webhook = docs.schemas['WebhookCreated'] = {...}
'404': errorResponse('No such webhook'),` | The file header says it is generated from the field list. The patch appended at the bottom could be lost on regeneration. The rotate operation lists only 404, although it can also return 400 and 403. |

Acceptance points:

- met: F1: viewer gets 403 `forbidden` on every documented non-GET and on no documented GET; operator allowed on all (Added `{ config: { permission: 'categories:write' } }` to PATCH/DELETE /categories/:id, `notes:write` to POST /notes and /notes/batch, `tags:write` to the tag writes and the entry attach/detach, and `recurring-rules:write` to POST /recurring-rules/run-due. Test 'refuses a viewer on every documented write and on no documented read' walks every operation in the API document.)
- met: F1: safeguard so a route cannot be open to every authenticated key by accident (`app.addHook('onRoute', assertRouteGuarded)` throws 'declares neither config.permission nor config.public', public writes and mismatched read/write permissions. `authorize` now throws when `permission === undefined`. Test 'refuses to register a route that is open...' covers it.)
- met: F2: secret appears only in the single and batch create replies; absent from get, list, update, API document and audit rows (`Webhook` no longer has `secret`, and `WebhookRecord extends Webhook` adds it. `create` records `after: withoutSecret(created)`. The `"secret"` entry is removed from the `Webhook` schema and a `WebhookCreated` schema is added. Migration 103 scrubs old audit rows with `json_remove(after_json, '$.secret')`. Test 'shows the secret only when the webhook is created'.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }, new secret signs deliveries and ping, old one does not, audited without the secret, viewer 403, unknown 404, malformed 400, documented with its permission (`app.post('/webhooks/:id/rotate-secret', { config: { permission: 'webhooks:write' } }, ...)`; `rotateSecret` returns `{ id, secret }` and audits `webhook.secret_rotated` with secret-free before/after; `ping` uses `getRecord`; OpenAPI path with `'x-permission': 'webhooks:write'`. Test 'rotates the secret...' compares HMACs; test 'treats rotation as a write...' covers 403/404/400.)
- met: F2: signature scheme unchanged (`deliver` only changes its parameter type to `WebhookRecord`; the signing code is not in the diff.)
- met: F3: attachment or note with a missing entity or an entity of another type is 400 `validation_error` with an issue at path `entityId`, for every accepted type; a batch with one bad row writes nothing; valid ones still accepted (`assertEntityExists(...)` inside the transaction in both `create` methods throws `ValidationError(..., [{ path: 'entityId', message: ... }])`. Test 'accepts every entity type with a real row and refuses missing or mistyped ids' and test 'writes nothing from a batch with one bad row'.)
- met: F4: config reads RATE_LIMIT_WRITES_PER_MINUTE (default 120) and RATE_LIMIT_FAILED_AUTH_PER_MINUTE (default 20) into `rateLimit`; invalid values rejected with the variable name; 0 turns the limit off (`readStrictInteger` throws `${name} must be a non-negative integer`; `limiterFor` returns undefined for 0. Config test covers defaults, 0 and bad values ('-1','1.5','abc','10x',' ').)
- met: F4: `buildApp({ rateLimit })`; without it nothing is limited and no limit header is sent (`...(options.rateLimit ? { throttle: new RequestThrottle(clock, options.rateLimit) } : {})`; test 'limits nothing and sends no limit header without the option, or with 0'. `server.ts` passes `rateLimit: config.rateLimit`.)
- met: F4: over a limit 429 `rate_limited` with `retry-after`; writes carry `ratelimit-limit`/`ratelimit-remaining`; reads not counted; one-minute resetting windows (`RequestThrottle.write` skips non-write methods, sets the headers, and `refuse` sets `retry-after` and throws `RateLimitedError`. Test asserts 429, `retry-after` '60', reads 200, and a reset after `clock.advance(60_000)`.)
- met: F4: write budget keyed to the key itself; a forged key resembling a real one never consumes the real key's budget; failed auth throttled per address and never affects a valid key (`this.writes.take(keyId)` is called only after `authenticate` succeeds, replacing the old `apiKey.slice(-12)` key. `failedAuth.take(request.ip)` is called only in the catch around `authenticate`. Tests 'never charges a forged key...' and 'throttles failed authentications per address...'.)
- met: F4: /health and /openapi.json never limited (Public routes return before any throttle call in the onRequest hook. Test requests both repeatedly under a limit of 1.)
- met: Existing tests kept, tests asserting old behaviour updated, docs in step, tests added for the four findings (The helpers, CLI, client and module tests are pointed at real entities. The README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and PERMISSIONS docs are updated. New test/integration/security-review.test.ts plus the rate-limit and config tests.)

Questions a reviewer would ask:

- The new test calls `buildApp({ ..., onRoute(route) {...} })`. Where does the `onRoute` option come from? It is not in `BuildAppOptions` in this diff, and if it does not exist, the route map is empty and the 'matching the route table' assertion cannot pass.
- One hidden test failed (21/22). Which one, and does it touch something not shown in the diff, such as an `x-permission` entry for `/recurring-rules/run-due` or the tag attach/detach operations? Their OpenAPI changes are absent here, while the permission test requires a documented permission on every operation.
- Does the idempotency store keep the create-webhook response, secret included, and replay it?
- Do outbox events such as `webhook.created` carry the full row? The audit scrub covers only `audit_log`.
- Is `trustProxy` set in production, and is a per-address bucket the intended key for failed auth behind it?

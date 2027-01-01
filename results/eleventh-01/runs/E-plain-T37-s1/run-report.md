# Run E-plain-T37-s1

Arm E-plain (builder-pipeline-plain) · task T37 (security-audit) · seed 1 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 458/458 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 42 | record.json turns |
| Wall time (agent) | 8.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 82 / 39986 / 4000755 / 134110 | record.json tokens |
| Cost | $1.34 | record.json costUsd (harness transcript) |
| Diff | +765 −121 in 39 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/cli/commands/webhooks.ts, src/core/audit.ts, src/core/migrations.ts, src/modules/entity-reference.ts, src/shared/errors.ts; forbidden touched: src/core/migrations.ts; patch size ratio 2.01 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 4 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 41 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.34 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.15 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings: it adds per-route write permissions plus a registration-time guard, removes the webhook secret from every read, the API document and audit rows and adds rotation, validates entity references for attachments and notes, and adds key-id-based write limits and per-address failed-auth limits. The remaining issues are minor: the failed-auth limiter is never swept, the README routes table is broken by a misplaced paragraph, and there are a few small nits.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Failed-auth limiter is never swept, so its buckets grow without bound | `const failedAuth = limits && limits.failedAuthPerMinute > 0
    ? new RateLimiter({ clock, limit: limits.failedAuthPerMinute, windowSeconds: 60 })
 ...
  const ` | `registerRateLimit` calls `limiter.sweep()` every 1000 requests, but only on its own write limiter. The separate failed-auth `RateLimiter` is only ever `take`n, so one bucket per distinct failing address stays in memory forever. A client that can present many source addresses (IPv6, or a proxy chain) can grow it steadily. |
| P2 | README: new paragraph inserted in the middle of the routes table | `\| `GET` \| `/attachments/by-entity/:entityType/:entityId` \| Attachments of one entity \|
+
+A webhook's signing secret is returned once, ... issue at `entityI` | The prose lands between two rows of the same table, so the audit, events, reports and any following rows render as stray text or a headerless table. The documentation is correct in content but the Routes section is now malformed. |
| nit | Rotate-secret operation documents only 404 | `'200': jsonResponse('The webhook id and its new secret', ref('RotatedSecret')),
          '404': errorResponse('No such webhook'),` | The task specifies 400 for a malformed id; the API document does not list it for this operation. Other operations may add 400 and 403 through `operation()`, which I cannot see here. |
| nit | Dead address branch in keyFor | `return request.apiKey ? `key:${request.apiKey.id}` : `ip:${request.ip}`;` | The write hook returns early on `!request.apiKey`, so the `ip:` branch is unreachable. It is harmless, but it suggests anonymous writes are still bucketed when they are not. |
| nit | Batch reference check runs twice, and the row index is only in the message | `inputs.forEach((input, row) => assertEntityExists(this.deps.repos, input.entityType, input.entityId, row));
    return transaction(this.deps.db, () => inputs.ma` | Each row is looked up once before the transaction and again inside `create`. The row position appears in the message text, while `details.path` stays `entityId`. Both are acceptable, but one pass inside the transaction would be simpler. |
| nit | A valid key's POST to an unknown route spends write budget | `if (!methods.has(request.method) \|\| request.routeOptions.config.public \|\| !request.apiKey) {
      return;
    }` | Auth lets a 404 request through with `request.apiKey` set, so a write to a route that does not exist is counted against the key. This is minor and arguably correct. |

Acceptance points:

- met: F1: viewer gets 403 forbidden on every documented non-GET operation and on no documented read; operator allowed (Added `{ config: { permission: 'categories:write' } }` to PATCH/DELETE /categories/:id, `tags:write` to all tag writes including `/tags/:id/entries/:entryId`, `notes:write` to POST /notes and /notes/batch, and `recurring-rules:write` to POST /recurring-rules/run-due. Test 'refuses a viewer on every documented write and lets the viewer through on every documented read' walks `buildOpenApiDocument` paths.)
- met: F1: safeguard so a route can never be open to every authenticated key (`app.addHook('onRoute', assertRouteGuarded)` throws at registration for a route with no permission or the wrong :read/:write suffix. `authorize` now does `throw new ForbiddenError('This route declares no permission')`. Tests: 'refuses to register a route without a permission...' and 'fails app construction when a route lacks a permission'.)
- met: F2: secret shown once in single and batch create replies; absent from get, list, update replies, the API document and audit rows (`Webhook` no longer has `secret`; `WebhookRecord` does and only `create`/`createMany` return it. Audit uses `after: withoutSecret(created)`. The `"secret"` entry was removed from the `Webhook` schema and its `required` list. Test 'shows the secret in the create replies only' and 'keeps the secret out of the API document and the audit rows'.)
- met: F2: POST /webhooks/:id/rotate-secret returns 200 {id, secret}; later deliveries and ping use the new secret; old one stops signing (`rotateSecret` returns `{ id, secret }`; `ping` now uses `this.record(id)` and `activeFor` returns `WebhookRecord`. Test 'rotates the secret...' checks `signedWith(body.secret, request)` is true and `signedWith(created.secret, request)` is false.)
- met: F2: rotation is a write: viewer 403, unknown 404, malformed 400, audited without the secret, in the API document with its permission (Route has `permission: 'webhooks:write'`; audit action `webhook.secret_rotated` with before/after from `get`; openapi `'x-permission': 'webhooks:write'`. Test 'treats rotation as a write...'.)
- met: F3: attachment or note whose entity is missing or of another type gets 400 validation_error with an issue at entityId; a bad batch writes nothing; valid references still accepted (`assertEntityExists` throws `ValidationError('Invalid entity reference', [{ path: 'entityId', ... }])`; `createMany` validates every row before the transaction. Per-type tests loop over `attachmentTypes` and `noteTypes`; 'a batch with one bad row writes nothing'.)
- met: F4: loadConfig exposes rateLimit.writesPerMinute and failedAuthPerMinute with defaults 120 and 20; invalid values rejected naming the variable; 0 disables (`readLimit` throws `${name} must be a non-negative integer, got "${raw}"`; `if (limits && limits.writesPerMinute > 0)` and `limits.failedAuthPerMinute > 0` gate each limiter. Config tests.)
- met: F4: buildApp takes rateLimit option; without it nothing is limited and no header is sent (`rateLimit?: RateLimitSettings` in `BuildAppOptions`; test 'limits nothing without the option' asserts `reply.headers['ratelimit-limit']` is undefined.)
- met: F4: 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads never counted; one-minute windows reset (The write hook returns early unless the method is in `['POST','PATCH','PUT','DELETE']`. Test asserts the headers, 10 GETs not consuming budget, and `clock.advance(60_000)` restoring access.)
- met: F4: write budget belongs to the key, not the presented bytes; failed auth throttled per address and never affects a valid key (`keyFor` is now `request.apiKey ? \`key:${request.apiKey.id}\` : ...`, replacing the old `apiKey.slice(-12)`. Tests 'never lets a forged key that resembles a real one spend the real budget' and 'throttles failed authentications per address without touching a valid key'.)
- met: F4: GET /health and GET /openapi.json never limited (Both are `config.public`, so auth returns early and the write hook skips them; test 'never limits health or the document'.)
- met: Existing tests updated where they asserted the old behaviour; documentation kept in step; tests added for the four findings (Helpers `createReference`, `sampleAttachmentFor` and `sampleNoteFor` added and existing tests switched to them; the permissions 'known open routes' test now asserts `[]`; new `test/integration/security-findings.test.ts`; README, CONVENTIONS, PERMISSIONS, ERROR_CODES and ARCHITECTURE updated. The README edit is badly placed (see findings).)

Questions a reviewer would ask:

- Does the idempotency store keep and replay the response body of POST /webhooks and /webhooks/batch when an Idempotency-Key is reused? If so, the secret is persisted and shown again on replay, which goes against 'shown once'. Was this checked?
- Failed authentication is counted only after a key has already been rejected, so once the budget is spent a correct guess still authenticates (wrong guesses just get 429 instead of 401). Is that the intended reading of the spec's 'a valid key from the same address is never affected'? If so, should the docs say that the limit shapes responses rather than capping guesses?
- Does the `webhook.created` or any other outbox event payload carry the secret? The service does not appear to publish one, but the outbox code is not in this diff.
- Does the audit table have any hash chain or tamper evidence that the version 103 scrub migration would break? Its test runs against a hand-built table, not the real schema.

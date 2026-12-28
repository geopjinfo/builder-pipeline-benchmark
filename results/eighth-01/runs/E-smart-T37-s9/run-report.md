# Run E-smart-T37-s9

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 9 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 450/450 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 18 | record.json turns |
| Wall time (agent) | 15.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 32 / 8407 / 625938 / 41102 | record.json tokens |
| Cost | $1.43 | record.json costUsd (harness transcript) |
| Diff | +752 −82 in 40 files | record.json diff |
| Scope | superset; extra files: logs/tasks/898d0c2f-baec-445d-8a80-4c856bc03bdd.md, src/modules/categories/openapi.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/shared/errors.ts; forbidden touched: none; patch size ratio 1.89 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 7 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 62 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.43 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.24 · module-builder 1.05 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/sec-review.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with sound mechanisms: per-route permissions plus a startup guard, public webhook shapes with a rotate route, entity-existence checks in the services, and key-id and address-based limiters. It leaves secrets already written to existing audit rows in place, and a few tests and guards are weaker than they look (the unchecked cast, the filtered viewer test, the per-request sweep).

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Secrets already in the audit table are left in place | ``this.deps.audit.record({ actor, action: 'webhook.created', entityType: 'webhook', entityId: created.id, after: toPublicWebhook(created), requestId });`` | The task says no audit row carries the secret, and the review was run against a live instance. Every webhook created or updated before this change has its secret in `before_json`/`after_json`, and the change adds no migration or scrub. The leak stays readable wherever audit rows are read (`/audit/webhook/:id`). The new test only checks rows written during the test. |
| P2 | Cast hides a non-exhaustive entity-type map in both services | ``}[entityType as 'account' \| 'entry' \| 'invoice' \| 'payment' \| 'counterparty']();`` | The `as` cast switches off the compiler check that every entity type the schema accepts has a lookup. A type missing from the map would be an undefined call and a 500 instead of a 400. The same block is copied into the attachments and notes services, together with an unused-looking `type CreateInput` alias. The tests hard-code the type lists instead of deriving them from the schema. |
| P2 | The failed-auth limiter sweeps on every request once 10k buckets exist, and memory is still unbounded inside a window | ``if (this.buckets.size >= 10_000) {
      this.sweep(); // bounds the memory of a flood of distinct addresses`` | If the buckets belong to the current window, sweep removes nothing. A flood from many addresses (easy with IPv6) then costs an O(n) scan per request while the map keeps growing, so the comment's claim is not true. The request is not bounded by an LRU or a hard cap. |
| P2 | The permission test skips documented operations that lack an x-permission | ``const operations = documentedOperations().filter((op) => op.permission !== undefined);`` | A documented write whose route or document entry lost its permission is dropped from the viewer 403 check. The cross-check test passes silently when both the route lookup and the document entry are undefined, apart from the `/metrics` special case. The operator test also drops `api-keys:write`, so 'operator allowed on all' is not verified for that permission. |
| nit | Stray task log committed | ``+++ b/logs/tasks/898d0c2f-baec-445d-8a80-4c856bc03bdd.md`` | This file is a copy of the task prompt and has no part in the service. |
| nit | Style slips | ``      'x-permission': 'categories:write',` (mis-indented in the openapi files); `const app = buildApp({ db: rateLimit ? db : openMemoryDatabase(), ...` ; `docs` | The indentation is off. The extra in-memory database in the test helper is never closed. `WebhookCreated` is bolted onto the docs object after construction instead of being declared with the other schemas. |

Acceptance points:

- met: F1: a viewer gets 403 forbidden on every documented non-GET operation and on no documented read; an operator is allowed on all of them (Permissions added: `app.patch('/categories/:id', { config: { permission: 'categories:write' } }`, the notes and tags write routes, and `app.post('/recurring-rules/run-due', { config: { permission: 'recurring-rules:write' } }`. Test 'refuses a viewer with 403 forbidden on every documented write and never on a documented read' in route-permissions.test.ts covers it. The operator test excludes `api-keys:write`. The viewer test only visits operations that carry an `x-permission`.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', assertRouteGuarded);` throws when a route has neither `config.public` nor `config.permission`. `authorize` now throws `ForbiddenError` for an undefined permission instead of `return`. Test 'refuses to register a route that has neither a permission nor public'.)
- NOT met: F2: the secret appears only in the single and batch create replies, and in no read, list or update reply, API document schema or audit row (New replies and new audit rows are clean (`after: toPublicWebhook(created)`, `PublicWebhook`, `secret` removed from the `Webhook` schema, `WebhookCreated` added). Nothing scrubs audit rows already written, and the secrets in them stay readable on an existing database.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }, signs deliveries and ping with the new secret, 404 for an unknown id, 400 for a malformed id, viewer refused, audited without the secret, documented with its permission (`app.post('/webhooks/:id/rotate-secret', { config: { permission: 'webhooks:write' } }`, `service.rotateSecret`, audit action `webhook.secret_rotated` with no before/after, `'x-permission': 'webhooks:write'`. Test 'rotates the secret: answers { id, secret }, signs deliveries and the ping with the new secret only' and the viewer/404/400 test.)
- met: F2: signature scheme unchanged (The signing code is not touched. The test recomputes `sha256=` HMAC over `${timestamp}.${body}` with the new secret.)
- met: F3: an attachment or note whose entity is missing or of another type is refused with 400 validation_error at path entityId, for every accepted entity type, and a batch with one bad row writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', message: ... }])` inside the `transaction` of `create`, which `createMany` also uses. entity-references.test.ts has 'refuses a ... whose entity does not exist, for every type', '... another type' and 'writes nothing when one ... of a batch is refused'. The test hard-codes the entity types.)
- met: F4: config exposes rateLimit.writesPerMinute / failedAuthPerMinute with defaults 120 and 20, rejects bad values naming the variable, 0 turns the limit off (`readLimit` throws `${name} must be a non-negative integer`. Config tests cover '-1','1.5','abc','12abc','1e3', and the default and 0 cases.)
- met: F4: buildApp takes rateLimit; without it nothing is limited and no limit header is sent (`registerAuth(app, { ..., failedAuth: options.rateLimit ? createFailedAuthLimiter(...) : undefined })`. Test 'limits nothing without the option' asserts `ratelimit-limit` is undefined over 30 writes.)
- met: F4: over a limit answer 429 rate_limited with retry-after; writes carry ratelimit-limit/remaining; reads are not counted; one-minute windows reset (Test 'bounds the writes of one key per minute, counts no read, and resets with the window' checks headers `'2'`/`'1'`, `retry-after '60'` and `clock.advance(60_000)`.)
- met: F4: write budget belongs to the key id, so a forged lookalike never consumes it; failed authentications are throttled per address and never affect a valid key (`return request.apiKey ? `key:${request.apiKey.id}` : undefined;` and `options.failedAuth.take(request.ip)` only inside the catch of `authenticate`. Tests: 'keeps one budget per key and lets a forged lookalike never consume the real key budget' and 'throttles failed authentications per client address and never touches a valid key'.)
- met: F4: GET /health and GET /openapi.json are never limited (Public routes return before authentication, so the failed-auth limiter is never consulted for them. The limiter is not applied to them in the write-limit hook either. The test sends 5 requests each with both limits at 1.)
- met: Existing tests updated only where they asserted the old behaviour; docs kept in step; tests added for the four findings (CLI, client and module tests changed only to supply real entity ids or to drop `secret` from reads. README, CONVENTIONS, ERROR_CODES and PERMISSIONS were updated. New files: route-permissions, webhook-secret, entity-references and rate-limit-config tests.)

Questions a reviewer would ask:

- Can existing audit rows of webhooks be scrubbed, for example by a migration that removes `secret` from `before_json` and `after_json`? If not, should the secrets of already-leaked webhooks be rotated by an operator, and where is that stated?
- Which entity types do the attachment and note schemas accept? Is each one in the lookup map, and could the map be typed so that a missing type fails the build?
- Can PATCH of an attachment or note change `entityId` or `entityType`? If so, is the existence check applied there too?
- Does the create reply of webhooks pass through anything that stores the response body (idempotency store, outbox event payload), which would persist the secret?
- Is `trustProxy` configured in production? If not, `request.ip` is the proxy's address and every failed login shares one bucket.
- Should the rotate-secret operation document its 400 response like the other id routes?

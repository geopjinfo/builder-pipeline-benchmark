# Run E-smart-T37-s8

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 8 · manifest 9d732c413b059799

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
| Wall time (agent) | 11.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 30 / 7612 / 635454 / 43928 | record.json tokens |
| Cost | $1.30 | record.json costUsd (harness transcript) |
| Diff | +633 −66 in 34 files | record.json diff |
| Scope | superset; extra files: logs/tasks/f1e6bfca-d8f7-4b50-8b79-d800966a4a63.md, src/modules/categories/openapi.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts; forbidden touched: none; patch size ratio 1.59 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 4; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 4 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 60 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.30 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.25 · module-builder 0.90 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/api-security-findings.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings: it adds the missing permissions and a startup guard against routes without one, strips the secret from replies, the API document and new audit rows, adds `rotate-secret`, validates entity existence by type, and adds key-id-based write limiting and per-address failed-auth limiting, with tests and docs. The main gap is that secrets already stored in historical audit rows are left in place, and the failed-auth limiter has an unbounded-growth and proxy-address weakness.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Secrets already stored in audit rows are not removed | `this.deps.audit.record({ actor, action: 'webhook.updated', entityType: 'webhook', entityId: id, before: withoutSecret(existing), after: withoutSecret(updated), ` | The fix only stops new rows from carrying the secret. The finding was reproduced on a running instance, so `webhook.created`, `webhook.updated` and `webhook.deleted` rows written before the change still hold plaintext secrets, and the audit read route still serves them to any key that can read audit. The task requires that no audit row carries it. A data migration that scrubs `secret` from existing rows is missing, and no test seeds a legacy row. |
| P2 | Failed-auth limiter is never swept, so its buckets grow without bound | `const failedAuth = options.rateLimit && options.rateLimit.failedAuthPerMinute > 0
    ? new RateLimiter({ clock, limit: options.rateLimit.failedAuthPerMinute, w` | `limiter.sweep()` is called only from the write limiter's hook in `registerRateLimit`. The per-address limiter gets one map entry per client address and never drops expired ones, so an attacker rotating source addresses (easy with IPv6) can grow memory. The limiter should be swept periodically. |
| P2 | Per-address throttle depends on request.ip with no stated proxy handling | `const decision = options.failedAuth.take(`ip:${request.ip}`);` | Behind a reverse proxy without `trustProxy`, all clients share one bucket, so one attacker can lock out every legitimate failed-auth path. With a naive `trustProxy: true`, the attacker can rotate the X-Forwarded-For header. Nothing in the diff documents or tests which applies. |
| P2 | Rotation and create replies carry a secret without cache directives | `return service.rotateSecret(id, request.actor, request.id);` | The reply is the only place the new secret is shown, yet no `cache-control: no-store` is set. Intermediaries or clients may cache it. |
| nit | Rotate-secret OpenAPI entry documents only 200 and 404 | `'200': jsonResponse('The webhook id and its new secret', ...),
          '404': errorResponse('No such webhook'),` | The 400 (malformed id) and 403 (forbidden) answers the task spells out are not in the document, so the documented operation is incomplete. |
| nit | Secret generation duplicated | `const secret = randomUUID().replace(/-/g, '');` | `rotateSecret` repeats the generation recipe of `create`, so the two can drift apart. |
| nit | Mis-indented 'x-permission' lines and a stray task log committed | `      'x-permission': 'categories:write',` | The added keys sit at the wrong indent inside the operation objects. The added file `logs/tasks/f1e6bfca-...md` is a copy of the task prompt and is noise in the repo. |

Acceptance points:

- met: Viewer gets 403 forbidden on every documented non-GET operation (Missing permissions added, e.g. `app.patch('/categories/:id', { config: { permission: 'categories:write' } }, ...)`, the same on tags, notes, and `/recurring-rules/run-due`. Test: 'refuses a viewer with 403 forbidden on every documented non-GET operation...' and the route-table variant.)
- met: Viewer refused on no documented read (Test 'refuses a viewer on no documented read' (excludes /metrics, which is public).)
- met: Operator allowed on all write operations (Same test asserts operator status is neither 403 nor 401 (the /api-keys paths are skipped as admin-only).)
- met: Safeguard: a route can never be open to every authenticated key by accident (`app.addHook('onRoute', ...)` throws 'declares neither config.permission nor config.public'. Test: 'registering a route without a permission or public flag fails'; also 'every non-GET documented operation names a permission'.)
- met: Secret shown once, in single and batch create replies (`create` still returns `created`; the route is unchanged. Test asserts `/^[0-9a-f]{32}$/` on both the create and the batch replies. The OpenAPI create responses use `WebhookCreated`.)
- met: No GET, list or update reply carries the secret (`return withoutSecret(service.get(id))`; `page.items.map(withoutSecret)`; `withoutSecret(service.update(...))`. Test checks get, list and patch bodies.)
- met: Webhook schema of the API document has no secret (`"secret"` removed from `required` and `properties` of `webhookSchema`. Test checks the `Webhook` schema string for 'secret'.)
- NOT met: No audit row carries the secret (New rows use `after: withoutSecret(created)` etc., and the rotate audit has no payload. Nothing scrubs audit rows already written, and these still hold the secret on any running instance.)
- met: POST /webhooks/:id/rotate-secret: 200 {id, secret}, new secret signs deliveries and ping, old one no longer signs, signature scheme unchanged (`rotateSecret` returns `{ id, secret }`. Test compares `x-ledger-signature` with the HMAC of the new secret and asserts it differs from the old one's HMAC.)
- met: Rotation: viewer refused, unknown id 404, malformed id 400, audited without secret, in API document with permission (Route config `webhooks:write`; the `idParamSchema` parse gives 400; `NotFoundError` gives 404; the audit action is `webhook.secret_rotated`; the doc has `'x-permission': 'webhooks:write'`. Tests cover each.)
- met: Attachment/note with missing entity or wrong-type id gives 400 validation_error with issue at path entityId, for every accepted type (`assertEntityExists` checks per-type repos and throws `ValidationError('Invalid attachment', [{ path: 'entityId', ...}])`. The test loops over attachment types (entry, invoice, payment, counterparty) and note types (account, entry, invoice, counterparty), covering missing and wrong-type ids.)
- met: A batch with one bad row writes nothing; valid entities still accepted (Test 'writes nothing when one row of a batch points at a missing entity' asserts a 400 and a total of 0 for both modules; the 201 case is checked in the loop.)
- met: loadConfig exposes rateLimit.writesPerMinute and failedAuthPerMinute, defaults 120 and 20, rejects non-integers naming the variable, 0 disables (`readStrictInteger` throws `${name} must be a non-negative integer`; the config test covers 'many', '-1', '1.5' and '12abc'.)
- met: buildApp takes rateLimit option; without it nothing is limited and no header is sent (The limiter is created only `if (options.rateLimit && ... > 0)`. Test 'limits nothing and sends no limit header without the option'.)
- met: 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads not counted; windows reset (Test asserts the headers '2'/'1', four GETs not counted, 429 with retry-after '60', then 201 after `clock.advance(60_000)`.)
- met: Write budget belongs to the key id; forged lookalike never consumes it (`return request.apiKey ? `key:${request.apiKey.id}` : undefined;` and an early return when there is no bucket key. Test with forged and lookalike keys.)
- met: Failed auth throttled per address; valid key from the same address unaffected (`options.failedAuth.take(`ip:${request.ip}`)` only on `UnauthorizedError`. Test: after 429 for bad keys, a valid key still gets 200 and 201; revoked-key case covered.)
- met: /health and /openapi.json never limited (Public routes return early in auth. Test hits both five times with limits of 1.)
- met: Existing tests updated only where they asserted old behaviour; docs in step; tests added for the four findings (Updated tests use `withoutSecret` and `seedSampleEntities`. README, CONVENTIONS, ERROR_CODES and PERMISSIONS are updated. New file test/api/security-findings.test.ts.)

Questions a reviewer would ask:

- Do `createMany` for webhooks, and any outbox or event payload and delivery-log rows, ever contain the secret? The batch audit rows are not asserted in the tests.
- Will you add a migration to scrub `secret` from existing `audit_log` rows, or is that handled elsewhere?
- Does the deployment set `trustProxy`? If so, how is the per-address key meant to be derived?
- Should the failed-auth limiter be swept like the write limiter, and where?
- Do the client and CLI types still declare `Webhook.secret`, and should they gain a rotate call or a created-webhook type?
- Is an empty `RATE_LIMIT_*` value meant to count as unset (the default) rather than rejected?

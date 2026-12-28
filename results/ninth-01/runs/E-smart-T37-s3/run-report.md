# Run E-smart-T37-s3

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 3 · manifest 25212c4fc0d984b3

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
| Turns | 18 | record.json turns |
| Wall time (agent) | 14.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 30 / 8145 / 603172 / 43633 | record.json tokens |
| Cost | $1.49 | record.json costUsd (harness transcript) |
| Diff | +687 −80 in 40 files | record.json diff |
| Scope | superset; extra files: logs/tasks/cb9fd20f-61f5-4b79-8a55-a2d51e8a0875.md, src/core/entity-refs.ts, src/core/migrations.ts, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: src/core/migrations.ts; patch size ratio 1.74 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 6 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 1 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 67 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.49 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.25 · module-builder 0.88 · security-auditor 0.13 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: viewer writes are refused on the previously open routes and a registration-time guard prevents a repeat, the secret is exposed only on create and rotate, entity references are validated in the same transaction, and the limiters behave as specified. The remaining issues are minor: one redundant test, undocumented proxy-trust assumptions for per-address throttling, and a few documentation gaps.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Test that cannot fail once the safeguard exists | `it('declares a permission or public on every registered route', () => {
    const undeclared: string[] = [];
    ... buildApp({ db, logger: silentLogger, onRout` | registerAuth now throws on a route with no declaration, so buildApp would throw before this assertion ran. The `deepEqual(undeclared, [])` adds nothing beyond the registration test next to it. It is harmless but adds no coverage. |
| P2 | Failed-auth throttle keys on request.ip with no mention of proxy trust | `const decision = options.failedAuthLimiter.take(`ip:${request.ip}`);` | Per-address throttling is only meaningful if Fastify's `trustProxy` matches the deployment. Behind a proxy without it, every client shares one bucket, so one attacker can exhaust it for everyone's mistyped keys. Behind a proxy with it set wrongly, the address can be spoofed. Nothing in the diff documents or tests this. The unbounded growth of per-address buckets is also not addressed. |
| P2 | Rotate-secret operation documents only 404 | `'200': jsonResponse('The webhook id and its new signing secret', ref('WebhookSecret')),
          '404': errorResponse('No such webhook'),` | The route also answers 400 for a malformed id and 403 for a viewer, and the task states both. The permission is documented via `x-permission`, but the error responses are not. This is a minor documentation gap. |
| nit | Hand edit of a generated OpenAPI module | `/** OpenAPI fragment of the webhooks module. Generated from the field list; keep in step with schema.ts. */` | The `secret` property is deleted by hand and `WebhookCreated` duplicates the whole `Webhook` field list. The two schemas can drift apart if the field list changes. |
| nit | Unrelated assertion in the 'no option' test | `assert.deepEqual(loadConfig({}).rateLimit, { writesPerMinute: 120, failedAuthPerMinute: 20 });` | It sits at the end of 'limits nothing and sends no limit header without the option' and does not test the app. It duplicates the config test above it. |
| nit | Task log committed into the repository | `logs/tasks/cb9fd20f-61f5-4b79-8a55-a2d51e8a0875.md (new file: a copy of the task prompt)` | This is a process artifact, not part of the API change. |

Acceptance points:

- met: F1: a viewer is refused with 403 forbidden on every documented write; no documented read is refused; an operator passes (Added `{ config: { permission: 'categories:write' } }` to PATCH/DELETE /categories/:id, `notes:write` to POST /notes and /notes/batch, `tags:write` to all tag writes, and `recurring-rules:write` to POST /recurring-rules/run-due. test/integration/route-permissions.test.ts 'refuses a viewer on every documented write and on no documented read; an operator passes them all' walks every operation in the API document.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', ...)` in registerAuth throws `declares neither config.permission nor config.public`. `authorize` now does `throw new ForbiddenError('This route declares no permission')`. Test: 'refuses at registration a route that declares neither a permission nor public'.)
- met: F2: the secret is shown once, in the single and batch create replies (`create(...)` still returns `Webhook` with the secret. openapi: `'201': jsonResponse(..., ref('WebhookCreated'))` for create and batch. Test: 'shows the secret once, in the create replies, and never again'.)
- met: F2: no read, list or update reply, no part of the API document and no audit row carries the secret (`get`, `list`, `getMany` and `update` map through `toPublicWebhook`. Audit calls use `after: toPublicWebhook(created)`. The `secret` property is removed from the `Webhook` schema. Migration 103 `json_remove(after_json, '$.secret')` scrubs old audit rows.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }, signs with the new secret from then on (ping included), old secret no longer signs (`rotateSecret` returns `{ id, secret }`. `ping` uses `this.load(id)`. Test asserts `x-ledger-signature` equals `sign(body.secret)` and not `sign(created.secret)`.)
- met: F2: rotation is a write (viewer 403, unknown id 404, malformed id 400), audited without the secret, in the API document with its permission (`{ config: { permission: 'webhooks:write' } }`, `action: 'webhook.secret_rotated'` with public before/after, and openapi `'x-permission': 'webhooks:write'`. Test 'treats rotation as a write'.)
- met: F3: creating an attachment or note for a missing entity, or an id of another type, gives 400 validation_error with an issue at path entityId, for every entity type the two accept (`assertEntityExists` throws `new ValidationError(..., [{ path: 'entityId', ... }])`; an unknown type is also refused. It is called in AttachmentService.create and NoteService.create. Test loops over `attachmentTypes` and `noteTypes` for the missing and wrong-type cases.)
- met: F3: a batch with one bad row writes nothing; valid entities still accepted (The check runs inside `transaction(...)`. Test '/batch: one bad row writes nothing' asserts `pagination.total === 0`. The good-row cases return 201.)
- met: F4: config exposes rateLimit.writesPerMinute (120) and failedAuthPerMinute (20); an invalid value is rejected naming the variable; 0 turns the limit off (`readStrictInteger` throws `${name} must be a non-negative integer`. Config tests cover defaults, '-1', '1.5', '12x' and 'abc'. Zero is handled by `limits.writesPerMinute > 0` and `failedAuthPerMinute > 0` in app.ts.)
- met: F4: buildApp takes rateLimit; without it nothing is limited and no header is sent (`rateLimit?: { writesPerMinute; failedAuthPerMinute }`; registration is conditional on `limits`. Test 'limits nothing and sends no limit header without the option'.)
- met: F4: over a limit the answer is 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads not counted; windows reset (Test 'bounds the writes of one key per window, never counts reads, and resets' checks the headers, the 429, `retry-after` '60' and `clock.advance(60_000)`.)
- met: F4: the write budget belongs to the key (forged lookalikes never consume it); failed auths are throttled per address and never affect a valid key; /health and /openapi.json never limited (`keyFor` is now `request.apiKey ? `key:${request.apiKey.id}` : ...`. The failed-auth limiter is consulted only in the `catch` for `UnauthorizedError`. Tests 'keeps the budget with the key' and 'throttles failed authentications per address and never a valid key'.)
- met: Existing tests updated only where they asserted the old behaviour; documentation kept in step; tests added for all four findings (Fixtures use `createEntityFor`; webhook tests compare against `shown` (the created row minus its secret). README, CONVENTIONS, ERROR_CODES and PERMISSIONS are updated. New test files exist for each finding.)

Questions a reviewer would ask:

- Is `trustProxy` configured for production? What address does `request.ip` carry behind the deployment's proxy, and are the failed-auth buckets pruned?
- Does the `exists()` check on accounts, entries, invoices, payments and counterparties ignore soft-deleted or archived rows? Should an attachment or note be refused for those?
- Does the audit log carry a hash chain or integrity check that the in-place UPDATE in migration 103 would break?
- Do the webhook event payloads or delivery-log rows ever contain the signing secret? The diff only addresses reads, replies, the API document and audit rows.
- What happened to the old permissions.test.ts that 'lists the routes that still have' no permission? It is not in the diff.

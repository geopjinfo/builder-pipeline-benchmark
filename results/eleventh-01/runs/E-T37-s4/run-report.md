# Run E-T37-s4

Arm E (builder-pipeline) · task T37 (security-audit) · seed 4 · manifest 0b36449c0faae4f5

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
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 49 | record.json turns |
| Wall time (agent) | 9.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 94 / 37172 / 4739478 / 130477 | record.json tokens |
| Cost | $1.37 | record.json costUsd (harness transcript) |
| Diff | +649 −157 in 44 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/cli/commands/webhooks.ts, src/core/audit.ts, src/core/migrations.ts, src/modules/categories/openapi.ts, src/modules/entity-exists.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts; forbidden touched: src/core/migrations.ts; patch size ratio 1.83 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/rate-limit.test.ts (3 to 6 tests); test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 6 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 47 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.37 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.29 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/shared/shared.test.ts | grader.json visibleTestsExtended |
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

Summary: The change closes all four findings with a fail-closed `authorize` and a registration-time `assertRouteGuarded`, secrets kept out of replies, the API document and audit rows (with a scrub migration and a rotate endpoint), an existence check inside the write transaction, and rate limits keyed to the authenticated key id and the client address. The tests exercise each expected behaviour, including forged keys, batch rollback and per-type references; the defects left are minor: a README table broken by an inserted paragraph, a global tightening of `readInteger`, and write budget spent before the permission check.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | README table is broken by the inserted paragraph | `+\| `POST` \| `/webhooks/:id/rotate-secret` \| Replace the signing secret; ... \|
+
+A webhook's signing secret is shown once, in the reply that creates it ... ` | The paragraph sits in the middle of the 'Extra routes' table. The rows after it (`/webhooks/:id/deliveries`, tags, attachments, ...) lose their table header and render as loose text. The task asked for documentation kept in step, and this damages existing docs. |
| P2 | Strict integer parsing is applied to every existing env var, not only the new ones | `+  if (!/^\d+$/.test(raw.trim())) {
+    throw new Error(`${name} must be a non-negative integer, got "${raw}"`);
+  }` | `readInteger` is shared with PORT, JOB_POLL_INTERVAL_MS and JOB_CONCURRENCY. A value such as `3000abc` or `1.5` was previously accepted through `parseInt`. It now stops the server at startup. This is a behaviour change outside the four findings, and 'keep everything else as it is' was explicit. Scoping the stricter check to the rate-limit variables, or stating the change, would have been safer. |
| P2 | Write budget is spent before the permission check | `options.rateLimits?.takeWrite(request, reply, key.id);
    if (!request.is404) {
      ...
      authorize(key, request.routeOptions.config.permission);` | A write the key is not allowed to make (a viewer's 403) and a POST to an unknown path both consume the key's write budget. Once the budget is gone, a viewer receives 429 instead of the documented 403. The spec does not say whether refused writes count, so the order is a choice the author should state. |
| nit | Signing falls back to an empty secret | `return this.deliver({ ...hook, secret: this.deps.repos.webhooks.secretOf(id) ?? '' }, event);` | If the secret were ever missing, the ping would silently be signed with an empty HMAC key instead of failing. It cannot happen today because `get(id)` already succeeded, but it is a quiet failure mode. |
| nit | Dead code and leaked handles in the permissions test | `const bare = buildApp({ db: openMemoryDatabase(), logger: silentLogger });
    assert.ok(bare);` | `bare` asserts nothing useful, and its database and the `app` built just above it are never closed. Only `db` is closed. |
| nit | Test gaps | **unanchored** | The failed-auth tests exercise an unknown key and a missing key, but no revoked key. Rotation is tested through the ping path only, not through `dispatch`/`activeFor`. |
| nit | Field declared after its constructor assignment | `this.clock = clock;
  }

  private readonly clock: Clock;` | It works, but declaring `clock` with the other fields would be clearer. |

Acceptance points:

- met: F1: a viewer is refused with 403 forbidden on every documented write operation (Routes gain config: `{ config: { permission: 'categories:write' } }`, `'tags:write'`, `'notes:write'` and `'recurring-rules:write'` for `/recurring-rules/run-due`. Test 'refuses a viewer on every documented write and no documented read; an operator is allowed on all' walks `buildOpenApiDocument` and asserts `assert.equal(viewer.statusCode, 403, ...)` for every non-GET. A second test lists the eleven formerly open routes.)
- met: F1: a viewer is refused on no documented read (`assert.notEqual(viewer.statusCode, 403, `viewer GET ${path}`)` for every GET in the document.)
- met: F1: an operator is allowed on all documented operations (`assert.notEqual(operator.statusCode, 403, ...)`, but guarded by `if (path !== '/api-keys' && !path.startsWith('/api-keys/'))`, so the api-keys paths are not checked for the operator.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`authorize` now does `throw new ForbiddenError('This route declares no permission')`. `registerAuth` adds an `onRoute` hook calling `assertRouteGuarded`, which throws on 'declares neither config.permission nor config.public' and on a method/permission mismatch. Test: `assert.throws(() => app.get('/late-open', ...), /declares neither/)` and `assert.deepEqual(openRoutes(), [])`.)
- met: F2: the secret is shown once, in the single and batch create replies (`create(...): WebhookWithSecret` and `createMany(...): WebhookWithSecret[]`. Test: `batch.json().data[0].secret`.)
- met: F2: no read, list or update reply, API document schema, or audit row carries the secret (`secret` is removed from `Webhook` and `toWebhook`. The create audit does `const { secret: _secret, ...visible } = created;`. The OpenAPI `Webhook` schema drops it. Test checks get, list, update, /audit and /audit/webhook/:id for `!/"secret"/.test(res.body)`. Migration 103 scrubs old audit rows with `json_remove(before_json, '$.secret')`.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }, the only place the new secret is shown (`return { id, secret };` and test `assert.deepEqual(Object.keys(body).sort(), ['id', 'secret'])`.)
- met: F2: deliveries, including the ping, are signed with the new secret and the old one no longer signs (`ping` passes `secret: this.deps.repos.webhooks.secretOf(id)`; `activeFor` reads the secret from the DB. Test asserts `x-ledger-signature` equals `sign(body.secret)` and differs from `sign(hook.secret)`. Only the ping path is tested.)
- met: F2: rotation is a write: viewer 403, unknown id 404, malformed id 400, audited without the secret, documented with its permission (Route has `permission: 'webhooks:write'`. Audit action `webhook.secret_rotated` is recorded with no before/after. OpenAPI has `'x-permission': 'webhooks:write'`. Test covers 403, 404, 400, 401, the audit row and the document entry.)
- met: F2: signature scheme unchanged (`deliver` is untouched apart from its signature type `Webhook & { secret: string }`.)
- met: F3: attachment or note whose entity does not exist or is of another type is refused with 400 validation_error and an issue at path entityId, for every entity type (`assertEntityExists` throws `new ValidationError(..., [{ path: 'entityId', ... }])`, called inside `transaction` in both services. Test iterates `attachmentEntityTypes` and `noteEntityTypes`, checks the missing id and every other type's id, and asserts the `entityId` issue.)
- met: F3: a batch with one bad row writes nothing; valid references are accepted as before (Test '/batch: one bad row writes nothing' asserts `list.json().pagination.total, 0`. The ok case asserts 201 for each type.)
- met: F4: loadConfig exposes rateLimit.writesPerMinute and failedAuthPerMinute, defaults 120 and 20, rejects invalid values naming the variable, 0 turns off (`rateLimit: { writesPerMinute: readInteger(env, 'RATE_LIMIT_WRITES_PER_MINUTE', ...), ... }`. Error is `${name} must be a non-negative integer`. Test loops over '-1','abc','1.5','10x' with /RATE_LIMIT_WRITES_PER_MINUTE/. `make` returns undefined when limit is 0.)
- met: F4: buildApp takes rateLimit; without it nothing is limited and no header is sent (`...(options.rateLimit ? { rateLimits: new RateLimits(clock, options.rateLimit) } : {})`. Test 'limits nothing and sends no limit header without the option'.)
- met: F4: over a limit 429 rate_limited with retry-after; writes carry ratelimit-limit/remaining; reads never counted; one-minute windows reset (`reply.header('retry-after', ...)`, `setHeaders` in `takeWrite`, and `isWriteMethod` gating. Test asserts `first.headers['ratelimit-limit'], '2'`, `read.headers['ratelimit-limit'], undefined`, and `clock.advance(60_000)` followed by 201.)
- met: F4: write budget keyed to the key, so a forged lookalike never spends the real key's budget; failed auth throttled per address and never affects a valid key (`this.writes.take(keyId)` is called only after `authenticate` succeeds. `takeFailedAuth` uses `` `ip:${request.ip}` `` and only runs in the catch block. Tests 'never lets a forged key that ends like a real one...' and 'throttles failed authentication per address, never touches a valid key, and resets'.)
- met: F4: /health and /openapi.json never limited (Public routes return early in `onRequest` before any limit. Tests hit both 5 times with a 1/min limit.)
- met: Existing tests updated only where they asserted old behaviour; docs in step; tests added for all four findings (Helpers `sampleAttachmentFor`/`sampleNoteFor`/`createEntityId` replace the fake ids. The webhook tests drop `secret` before deepEqual. New files `entity-references.test.ts` and `webhook-secrets.test.ts`. README, CONVENTIONS, PERMISSIONS, ARCHITECTURE and ERROR_CODES are updated.)

Questions a reviewer would ask:

- The operator check in the all-operations test skips `/api-keys`. Is it deliberate that an operator is refused on those documented operations, given the task says an operator is allowed on all of them?
- Should a write that fails the permission check, or hits an unknown path, count against the key's write budget? Today it does, because `takeWrite` runs before `authorize`.
- `POST /webhooks` accepts an Idempotency-Key. Does the idempotency store keep the create reply, secret included, and replay it? If so, is that compatible with 'shown once'?
- The diff shows no OpenAPI changes for `POST/DELETE /tags/{id}/entries/{entryId}` or `/recurring-rules/run-due`. Do those operations already carry `x-permission`, or is the document out of step with their new permissions?
- Was tightening `readInteger` for PORT and the job settings intended, or should it apply only to the two new variables?

# Run E-T37-s5

Arm E (builder-pipeline) · task T37 (security-audit) · seed 5 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 443/443 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 44 | record.json turns |
| Wall time (agent) | 7.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 84 / 40908 / 4877130 / 155290 | record.json tokens |
| Cost | $1.52 | record.json costUsd (harness transcript) |
| Diff | +730 −158 in 41 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/api/openapi/types.ts, src/modules/categories/openapi.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/modules/webhooks/migration.ts, src/shared/errors.ts; forbidden touched: none; patch size ratio 2.01 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/rate-limit.test.ts (3 to 6 tests); test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 9 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 6 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 42 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.52 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.38 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings with code that matches the task. Routes get permissions, an `onRoute` guard and a fail-closed `authorize` enforce them, secrets are stripped from replies, docs and audit rows, rotation is added, entity existence is checked, and the limits are keyed on key id and client address. The remaining gaps are test-strength and operational: the sweep test skips operations lacking `x-permission`, the scrub migration is not exercised through the runner, and the idempotency and proxy-IP interactions are unverified.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | The viewer sweep silently skips any documented write that lacks `x-permission`, and never compares the documented permission with the route's | ``if (operation['x-permission'] === undefined) continue; // public routes: health, openapi, metrics`` | The task defines 'every write' by the API document. The diff adds `x-permission` to the docs for categories, tags and notes, but shows no doc change for `POST /recurring-rules/run-due` or `POST/DELETE /tags/{id}/entries/{entryId}`. Those are either already annotated or skipped by this test. A future write missing the annotation would drop out of the sweep unnoticed. Asserting that every non-public operation has an `x-permission`, and that it equals the route's `config.permission`, would close the hole. |
| P2 | The audit-scrub test does not exercise the migration through the runner | ``const scrub = migrations.find((m) => m.name === 'scrub_webhook_secrets_from_audit')!;
    ctx.db.exec(scrub.up);
    runMigrations(ctx.db);`` | The test runs the SQL by hand and then calls `runMigrations`. It shows the UPDATE works, but not that `webhooksSecretScrubMigration` is registered, ordered after the table exists and applied once on an existing database. It also relies on `migrations` from core containing module migrations; the diff does not show that. |
| nit | Mis-indented `x-permission` lines in the OpenAPI docs | ``        tags: ['categories'],
      'x-permission': 'categories:write',`` | The new lines are indented differently from the surrounding keys in categories, tags and notes. The existing webhooks docs already do this, so it may be the file's convention. |
| nit | Rotate-secret documents only 200 and 404 | ``'200': jsonResponse('The webhook id and its new secret', ref('WebhookSecret')),
          '404': errorResponse('No such webhook'),`` | The route also answers 400 for a malformed id and 401/403 for auth. Other operations in the file document only their main responses too, so this is minor. |

Acceptance points:

- met: Viewer gets 403 `forbidden` on every documented non-GET operation (Routes gain config, e.g. `app.patch('/categories/:id', { config: { permission: 'categories:write' } }`, `app.post('/recurring-rules/run-due', { config: { permission: 'recurring-rules:write' } }`; test 'refuses a viewer on every documented write and no documented read' walks `document.paths` and asserts 403 `forbidden` for each non-GET with an `x-permission`; the second test lists the 11 formerly open writes.)
- met: Viewer is refused on no documented read (`if (method === 'get') { assert.notEqual(viewer.statusCode, 403, ...) }`)
- met: Operator is allowed on all of them (`assert.notEqual(operator.statusCode, 403, ...)` for every documented operation except `x-permission === 'api-keys:write'`. That exception is presumably an existing admin-only rule; the diff does not change it.)
- met: Safeguard: a route can never again be open to every authenticated key by accident (`assertRouteDeclaresPermission` is called from `app.addHook('onRoute', ...)` and throws on a route with neither `config.public` nor a permission, or a permission that does not match the method. `authorize` now throws `ForbiddenError('This route declares no permission')`. Tested by 'refuses to register a route that declares no permission...' and 'has no route without a permission entry'.)
- met: Webhook secret shown once, in the single and batch create replies (`create(...): CreatedWebhook` returns `{ ...withoutSecret(created), secret: created.secret }`; `createMany` reuses it; the test asserts `batch.json().data[0].secret` matches `/^[0-9a-f]{32}$/`.)
- met: No read, list, update reply, API document or audit row carries the secret afterwards (`get`, `list`, `getMany` and `update` return `withoutSecret(...)`; audit uses `after: withoutSecret(created)`; the `secret` property and its `required` entry are removed from the `Webhook` schema; `secretScrubMigration` runs `json_remove(..., '$.secret')` on existing webhook audit rows; test 'shows the secret once...' checks replies, audit, events and the document.)
- met: POST /webhooks/:id/rotate-secret: 200 {id, secret}, new secret signs deliveries and ping, old one does not (`rotateSecret` in service and repository; `ping` now uses `this.record(id)`; the test compares the HMAC of every sent request against the rotated secret and not the old one.)
- met: Rotation is a write: viewer 403, unknown id 404, malformed id 400, audited without the secret, documented with its permission (Route config `webhooks:write`; audit action `webhook.secret_rotated` with `before: existing, after: this.get(id)`; the test asserts 403, 404, 400, 401, and `operation['x-permission'] === 'webhooks:write'`.)
- met: Attachment/note with a missing entity or an id of another type is 400 `validation_error` with an issue at path `entityId`, for every accepted entity type (`assertEntityExists` throws `new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])`. Tests loop over entry, invoice, payment, counterparty for attachments and account, entry, invoice, counterparty for notes, with a missing id and a wrong-type id.)
- met: A batch with one bad row writes nothing; right-type entities are accepted as before (`createMany` wraps the creates in `transaction(...)`; the tests check the totals are unchanged after the refused batch; the ok paths return 201.)
- met: Config: `rateLimit.writesPerMinute` (120) and `failedAuthPerMinute` (20), non-negative integer only, error names the variable, 0 = off (`readStrictInteger` throws `${name} must be a non-negative integer`; the test rejects 'abc','-1','1.5','10x',' '; `RequestLimits` sets a limiter to null when the value is 0.)
- met: `buildApp` takes `rateLimit`; without it nothing is limited and no limit header is sent (`...(options.rateLimit ? { limits: new RequestLimits(...) } : {})`; test 'limits nothing and sends no limit header when the app is built without the option'.)
- met: 429 `rate_limited` with `retry-after`; writes carry ratelimit-limit/remaining; reads uncounted; one-minute windows reset (`reply.header('retry-after', ...)` plus `RateLimitedError`; `setHeaders` is called only on write methods; the test asserts `read.headers['ratelimit-limit'] === undefined` and that `clock.advance(60_000)` resets the budget.)
- met: Write budget belongs to the key id; failed auth is per client address and never affects a valid key (`this.writes.take(`key:${keyId}`)` and `this.failedAuth.take(`ip:${request.ip}`)`; the forged-key test and the 'throttles failures per client address' test (a valid key keeps working, `remoteAddress: '10.0.0.9'` gets its own bucket).)
- met: /health and /openapi.json never limited (The public branch returns before any counting in the `onRequest` hook; asserted in both rate-limit tests.)
- met: Existing tests updated where they asserted old behaviour, docs kept in step, tests added for the four findings (permissions, rate-limit, webhooks and helper tests updated; new `test/integration/security-findings.test.ts`; README, CONVENTIONS, ARCHITECTURE, PERMISSIONS and ERROR_CODES edited.)

Questions a reviewer would ask:

- Does `POST /webhooks` honour `Idempotency-Key` (the client sends it)? If the idempotency store caches the reply, the secret is persisted there and replayed on a repeat call, which breaks 'shown once'.
- Is version 103 unique across `moduleMigrations`, and is `audit_log` free of an append-only trigger or hash chain that would make an UPDATE of historical rows a problem?
- Are the docs for `/recurring-rules/run-due` and `/tags/{id}/entries/{entryId}` (POST and DELETE) already annotated with `x-permission`? The diff does not touch them.
- The failed-auth limit keys on `request.ip`. Is `trustProxy` configured for production? Behind a proxy without it, every client shares one bucket and a mistyped key would get 429 instead of 401.
- Does `repos.<module>.exists` treat soft-deleted or archived rows as absent? A note or attachment on a deleted entity would otherwise be accepted.

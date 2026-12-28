# Run E-smart-T37-s8

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 8 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 449/449 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 17 | record.json turns |
| Wall time (agent) | 15.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 30 / 7041 / 635439 / 47207 | record.json tokens |
| Cost | $1.38 | record.json costUsd (harness transcript) |
| Diff | +747 −107 in 42 files | record.json diff |
| Scope | superset; extra files: logs/tasks/04a9224b-0742-4551-ab99-0a688405833f.md, src/modules/categories/openapi.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/shared/errors.ts; forbidden touched: none; patch size ratio 1.94 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 4 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 59 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches notes, webhooks | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.38 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.25 · module-builder 0.92 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/ledger-hardening.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with sound code and tests: per-route permissions plus a startup guard, a split Webhook/WebhookRecord type with a rotate endpoint, a transactional entity-existence check, and key-id-based write limits with a separate per-address failed-auth throttle. The main gap is that audit rows already stored still expose webhook secrets, and idempotency replay of the create reply is unaddressed.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Existing audit rows still carry webhook secrets | `this.deps.audit.record({ actor, action: 'webhook.created', entityType: 'webhook', entityId: created.id, after: toPublicWebhook(created), requestId });` | The fix only stops new audit rows from containing the secret. The reviewer reproduced the leak against a running instance, which already holds `webhook.created` and `webhook.updated` rows with the current secret in `before` and `after`. `GET /audit/webhook/:id` will keep returning those rows. Nothing in the diff adds a migration to scrub them or a redaction on the audit read path, so the 'no audit row carries it' requirement fails for existing data. |
| P2 | Entity-type map duplicated in two services and not tied to the schema enum | `const byType: Record<string, { exists(id: string): boolean }> = { account: repos.accounts, entry: repos.entries, invoice: repos.invoices, payment: repos.payment` | The identical map and check are copy-pasted into the attachment and note services. If either schema accepts an entityType not in the map, it is now always refused with a misleading 'no X with id'. If one is added later, it breaks silently. The tests list the types by hand instead of reading them from the schema. Share one helper typed against the schema's entityType union. |
| P2 | Create reply may be persisted and replayed by idempotency handling | `headers['idempotency-key'] = options.idempotencyKey;` | `POST /webhooks` accepts an Idempotency-Key. If the idempotency store keeps response bodies, the signing secret is stored at rest and returned again on every replay, which contradicts 'shown once'. The diff neither checks nor excludes this. |
| nit | Key is looked up twice per write | `const key = secret ? apiKeys.findBySecret(secret) : undefined;` | The limiter resolves the key before auth does the same lookup again, so every write costs two lookups. Resolving once and sharing the result on the request would avoid that. |
| nit | x-permission lines are mis-indented | `      'x-permission': 'categories:write',` | The added lines do not match the surrounding indentation in the generated docs files, although other operations in those files already have the same oddity. |
| nit | Rotate reads the webhook outside the transaction | `const existing = this.get(id);
    return transaction(this.deps.db, () => {` | The `before` snapshot is read before the transaction starts. A concurrent update could make the audit `before` stale. SQLite with a single writer makes this unlikely. |

Acceptance points:

- met: F1: viewer gets 403 forbidden on every documented non-GET operation, no 403 on documented reads, operator allowed on all writes (Routes gain `{ config: { permission: 'tags:write' } }`, `'categories:write'`, `'notes:write'` and `'recurring-rules:write'` on the previously open routes. The matching `'x-permission'` lines are added to the module docs. test/hardening/viewer-writes.test.ts sweeps every operation in /openapi.json for the viewer and the operator.)
- met: F1: safeguard so a route can never again be open to every authenticated key (`assertRoutesDeclarePolicy(declared)` is called at the end of `buildApp` and throws `routes without config.permission or config.public: ...`. A test covers the helper and another checks that every non-GET route has a permission the viewer lacks.)
- met: F2: secret shown once in the single and batch create reply; absent from get, list, update, the Webhook schema and audit rows (`export type Webhook = Omit<WebhookRecord, 'secret'>`; `get`/`list`/`update` return `toPublicWebhook(...)`; `after: toPublicWebhook(created)` in the audit; `"secret"` removed from the `Webhook` schema and kept only in `WebhookWithSecret`. Only rows written after this change are covered.)
- NOT met: F2: no audit row carries the secret (Only rows written from now on are clean. Nothing scrubs existing `webhook.created` or `webhook.updated` audit rows, which hold the current secret. No migration or read-time redaction appears in the diff.)
- met: F2: POST /webhooks/:id/rotate-secret returns 200 {id, secret}; later deliveries and ping signed with the new secret; viewer 403, unknown 404, malformed 400; audited without the secret; documented with its permission (`app.post('/webhooks/:id/rotate-secret', { config: { permission: 'webhooks:write' } }, ...)`; `return { id, secret: rotated.secret }`; `ping` uses `this.record(id)`. The test asserts `signPayload(body.secret, ...)` and not `signPayload(created.secret, ...)`, plus the 403/404/400 cases and the audit action `webhook.secret_rotated`.)
- met: F3: attachment or note with a missing entity, or an id of another type, is 400 validation_error with an issue at path entityId (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', message: ... }])` in both services. test/hardening/entity-refs.test.ts covers missing and foreign ids per type.)
- met: F3: a batch with one bad row writes nothing; valid entities still accepted (The check runs inside `transaction(...)` and `createMany` wraps the calls in one transaction. The test 'batch: one bad row writes nothing' asserts total 0. Existing tests and helpers were updated to create real entities.)
- met: F4: loadConfig exposes rateLimit.writesPerMinute (default 120) and failedAuthPerMinute (default 20); invalid values rejected naming the variable; 0 disables (`readCount` throws `${name} must be a non-negative integer, got "${raw}"`; defaults `{ writesPerMinute: 120, failedAuthPerMinute: 20 }`; the `> 0` guards in app.ts treat 0 as off. Config tests cover 'abc', '-1', '1.5' and '10x'.)
- met: F4: buildApp rateLimit option; without it nothing limited and no limit header (`if (options.rateLimit && options.rateLimit.writesPerMinute > 0)` and `options.rateLimit?.failedAuthPerMinute ?? 0`. The test 'limits nothing and sends no limit header without the option' checks this. server.ts passes `rateLimit: config.rateLimit`.)
- met: F4: 429 rate_limited with retry-after; writes carry ratelimit-limit/remaining; reads never counted; one-minute windows reset (The methods set is POST/PATCH/PUT/DELETE; the test asserts 429, `retry-after` '60', the headers, 10 GETs not counted, and 201 again after `clock.advance(60_000)`. `setHeaders` now uses the injected clock instead of `Date.now()`.)
- met: F4: budget belongs to the key id; a look-alike forged key never consumes it; failed auth throttled per address and never affects a valid key (`keyFor` returns `key:${key.id}` only for a resolved, non-revoked key; `createFailedAuthThrottle` is called only from the `UnauthorizedError` catch in auth. The tests cover a forged `forged-<last16>` key and a valid key staying 200/201 after the address is throttled.)
- met: F4: GET /health and GET /openapi.json never limited (`request.routeOptions.config.public` and the exempt prefixes in the write limiter; public routes return before authentication in `registerAuth`. The test hits both 5 times with both limits at 1.)
- met: Docs kept in step; tests added for the four findings; affected existing tests updated (README env table and routes, CONVENTIONS §6, ERROR_CODES, PERMISSIONS; four new test files under test/hardening; the permissions test's known set is emptied and client/cli/module tests adjusted.)

Questions a reviewer would ask:

- Do you plan to scrub or redact the secret in existing webhook audit rows, for example with a migration or read-time redaction? If not, why is leaving them acceptable?
- Does the idempotency store cache response bodies for POST /webhooks? If so, is the secret kept and replayed?
- Failed-auth throttling keys on `request.ip`. Is `trustProxy` configured in production? Otherwise every client behind a proxy shares one bucket, and one attacker can lock out legitimate failed-auth traffic.
- Are the tag attach/detach routes and `/recurring-rules/run-due` documented in the API document? The diff adds no `x-permission` for them, so the viewer sweep may not cover them.
- Which entity types do the attachment and note schemas accept? Does the five-entry map cover every one?
- Does the CLI need a `webhooks rotate-secret` command, given that the client gained `rotateSecret`?

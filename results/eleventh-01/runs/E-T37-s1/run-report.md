# Run E-T37-s1

Arm E (builder-pipeline) · task T37 (security-audit) · seed 1 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 22/22 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 471/471 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 22 | record.json turns |
| Wall time (agent) | 18.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 42 / 12095 / 1582523 / 94597 | record.json tokens |
| Cost | $1.97 | record.json costUsd (harness transcript) |
| Diff | +868 −205 in 45 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/cli/commands/webhooks.ts, src/core/audit.ts, src/core/migrations.ts, src/modules/attachments/openapi.ts, src/modules/categories/openapi.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/shared/errors.ts; forbidden touched: src/core/migrations.ts; patch size ratio 2.43 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/rate-limit.test.ts (3 to 12 tests); test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/permissions.test.ts (4 to 7 tests); test/modules/attachments.test.ts (13 to 15 tests); test/modules/notes.test.ts (12 to 14 tests); test/modules/webhooks.test.ts (12 to 16 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 4 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 3 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 97 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.97 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.56 · module-builder 0.78 · security-auditor 0.15 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/security-review.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings: it fixes the five unprotected route groups, adds a startup guard, a secret-free webhook view with a rotate endpoint and an audit-scrub migration, and entity existence checks inside the create transactions. It also adds a key-id and per-address throttle that runs inside the auth hook. The code matches the task, the tests exercise each expected behaviour including the forged-key and same-address cases, and the remaining issues are minor: eager existence queries and a possibly persisted idempotency copy of the secret.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Existence check runs four queries to use one | `const found = {
      entry: this.deps.repos.entries.exists(entityId),
      invoice: this.deps.repos.invoices.exists(entityId),
      payment: this.deps.repos.` | Every property of the object literal is evaluated eagerly, so each create issues four SELECTs (one per type) and keeps only one result. This also costs a batch of 100 rows 400 queries. Behaviour is correct, but a switch or a map of thunks would run one query per row and stay within the documented SQL budget. |
| P2 | A create reply with an Idempotency-Key may persist and replay the secret | `create(input: CreateWebhookInput, options: CreateWebhookOptions = {}): Promise<WebhookWithSecret> {
    const headers: Record<string, string> = {};
    if (opti` | Create accepts an Idempotency-Key, and the idempotency store is not touched in this diff. If it stores the response body, the signing secret now sits in `idempotency_keys` and is replayed on every retry. A replay of the create call is arguably fine, but the secret is then stored in plaintext in a second table outside the audit scrub. Nothing in the change or its tests shows this was considered. |
| nit | Comment refers to an identifier the repo does not define | `* Webhook secrets are never stored in audit rows (FIX-2).` | 'FIX-2' is meaningless to a later reader without the external review. Say 'security review finding 2' or link the document. |
| nit | Exported registerRateLimit and its options were removed | `-export function registerRateLimit(app: FastifyInstance, options: RateLimitOptions): RateLimiter {` | This is a public export that went away together with `methods` and `exemptPrefixes`. The only in-repo user was the test, and typecheck passes. Say so in the change description in case something outside the repo imports it. |

Acceptance points:

- met: F1: a viewer gets 403 forbidden on every documented non-GET operation and on no documented read; an operator is allowed on all (The five unprotected route groups now declare permissions, e.g. `app.patch('/categories/:id', { config: { permission: 'categories:write' } }, ...`, `app.post('/recurring-rules/run-due', { config: { permission: 'recurring-rules:write' } }, ...`, and the tags and notes routes. The test 'refuses a viewer on every documented non-GET operation and on no documented read; operator is refused only where grants() says so' walks the OpenAPI document.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`registerRouteGuard` throws in an `onRoute` hook: `throw new Error(`Route ... declares neither config.permission nor config.public`)`. `authorize` now denies an undefined permission: `if (permission === undefined || !grants(key.role, permission)) { throw new ForbiddenError(...)`. Tests: 'refuses at registration a route that declares neither a permission nor public' and 'has no route without a permission or a public flag'.)
- met: F2: the secret is absent from get, list, update replies, the Webhook schema and audit rows; it is shown only in single and batch create replies (`export type Webhook = Omit<StoredWebhook, 'secret'>`, `list(...)` maps `toPublicWebhook`, and the audit row uses `after: toPublicWebhook(created)`. `WebhookWithSecret` is used for the 201 replies of `/webhooks` and `/webhooks/batch`. Migration 103 scrubs old audit rows with `json_remove(before_json, '$.secret')`. Tests: 'shows the secret only in the create replies' and 'keeps the secret out of the audit trail and the OpenAPI document...'.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }; a viewer gets 403, an unknown id 404, a malformed id 400; it is audited without the secret and documented with its permission (Route `app.post('/webhooks/:id/rotate-secret', { config: { permission: 'webhooks:write' } }, ...`. `this.deps.audit.record({ actor, action: 'webhook.secret_rotated', entityType: 'webhook', entityId: id, requestId })` has no before or after. OpenAPI operation `rotateWebhookSecret` with `'x-permission': 'webhooks:write'` and responses 200, 400, 404. Test 'rotate-secret answers 404, 400 and 403'.)
- met: F2: after rotation, deliveries and the test ping are signed with the new secret and the old one no longer signs; the signature scheme is unchanged (`ping` and `deliveries` use `this.load(id)`, which returns the stored row with the secret. `activeFor` returns `StoredWebhook`. Test 'rotates the secret: new one signs, old one no longer does' compares `x-ledger-signature` to `sign(body.secret)` and `notEqual` to `sign(hook.secret)`.)
- met: F3: creating an attachment or note whose entity is missing or of another type gives 400 validation_error with an issue at path entityId, for every accepted entity type; a batch with one bad row writes nothing (`assertEntityExists` runs inside `transaction(...)` and throws `new ValidationError('Invalid attachment', [{ path: 'entityId', message: ... }])`. Attachments cover entry, invoice, payment and counterparty. Notes cover account, entry, invoice and counterparty. Tests: 'accepts an existing ${entityType}, refuses another type's id and a nonexistent id' and 'writes nothing from a batch that has one dangling row' for both modules.)
- met: F4: loadConfig exposes rateLimit.writesPerMinute (default 120) and failedAuthPerMinute (default 20) from the env; a non-integer is rejected with an error naming the variable; 0 turns the limit off (`readStrictInteger` throws `${name} must be a non-negative integer, got "${raw}"` for anything not matching `/^\d+$/`. Defaults are `rateLimit: { writesPerMinute: 120, failedAuthPerMinute: 20 }`. test/shared/rate-limit-config.test.ts covers '12abc', '-1', '1.5', 'abc', ' 5' and '1e3' for both variables.)
- met: F4: buildApp takes rateLimit; without it nothing is limited and no limit header is sent (`...(options.rateLimit ? { throttle: new RequestThrottle(clock, options.rateLimit) } : {})`. Test 'sends no limit header and limits nothing without the option'.)
- met: F4: over a limit the answer is 429 rate_limited with retry-after; writes carry ratelimit-limit and ratelimit-remaining; reads are never counted; windows are one minute and reset (`reply.header('retry-after', ...)` followed by `throw new RateLimitedError(...)`. `setHeaders` is called only from `countWrite`, which returns early unless `writeMethods.has(request.method)`. Tests 'answers 429 with headers after the write budget, never counts reads, and resets with the window' and 'counts PATCH, PUT and DELETE as writes too'.)
- met: F4: the write budget belongs to the key, so a forged look-alike never consumes it; failed auth is throttled per address and never affects a valid key from the same address (`this.writes.take(`key:${keyId}`)` is called after `authenticate` succeeds. `countFailedAuth` is called only inside the `catch` for `UnauthorizedError`. Tests 'never lets a forged look-alike of a real key spend its budget' and 'throttles a revoked key and leaves a valid key on the same address untouched'.)
- met: F4: GET /health and GET /openapi.json are never limited (The public branch returns before any throttle call: `if (request.routeOptions.config.public) { ... return; }`. Test 'does not limit health or the OpenAPI document'.)
- met: Existing tests that asserted the old behaviour are updated, docs are kept in step, and tests are added for the four findings (Helpers `createEntityOfType`, `createAttachment` and `createNote` create real rows. The webhook tests drop the secret from GET comparisons. README, CONVENTIONS, PERMISSIONS, ERROR_CODES and ARCHITECTURE are updated, and new test files cover the config and the audit-scrub migration.)

Questions a reviewer would ask:

- Does the idempotency store cache and replay the create reply for POST /webhooks? If so, is the secret stored in `idempotency_keys` acceptable, or should those rows be redacted?
- The failed-auth bucket is keyed by `request.ip`. Is Fastify's `trustProxy` set in production? Without it, every client behind a reverse proxy shares one bucket.
- Can PATCH on attachments or notes change `entityId` or `entityType`? If so, can an update re-introduce a dangling reference? The task only names create, but the same finding applies.
- Counting a write before the role check means a viewer's refused writes spend budget. Is this deliberate? The CONVENTIONS text says so, but the task does not.

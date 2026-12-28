# Run E-smart-T37-s4

Arm E-smart (builder-pipeline-smart) · task T37 (security-audit) · seed 4 · manifest 25212c4fc0d984b3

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
| Turns | 25 | record.json turns |
| Wall time (agent) | 15.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 48 / 16119 / 1138572 / 59415 | record.json tokens |
| Cost | $1.66 | record.json costUsd (harness transcript) |
| Diff | +806 −86 in 40 files | record.json diff |
| Scope | superset; extra files: logs/tasks/6ffb7514-368b-49f0-92ff-596fa3ffb6d7.md, src/modules/categories/openapi.ts, src/modules/notes/openapi.ts, src/modules/tags/openapi.ts, src/shared/errors.ts; forbidden touched: none; patch size ratio 2.02 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/webhooks.test.ts (3 to 3 tests); test/helpers.ts (0 to 0 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 5 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 67 | record.json toolCalls |
| Track reported | FIX | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.66 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.39 · module-builder 1.01 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/ledger-security.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with a sensible design: a route-registration guard, secrets split into a separate repository type, entity-existence checks in the transaction, and per-key and per-address limiters. Tests anchor each expected behaviour. The main gap is that audit rows written before this change still carry secrets, and there are smaller robustness issues around the empty-secret fallback and proxy addressing.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Audit rows already written still contain webhook secrets | `const { secret: _secret, ...visible } = created;
      this.deps.audit.record({ actor, action: 'webhook.created', entityType: 'webhook', entityId: created.id, a` | The fix only stops new audit rows from carrying the secret. Previously written `webhook.created`/`webhook.updated`/`webhook.deleted` rows hold the full entity including `secret`, and the change has no migration or scrub. On any existing instance the audit endpoint still returns the leaked secrets, and the review is about secrets that already leaked. Rotation fixes the live secret, but the old values stay readable in the audit trail. |
| P2 | Delivery silently signs with an empty secret if the lookup fails | `'x-ledger-signature': signPayload(hook.secret ?? this.deps.repos.webhooks.findSecret(hook.id) ?? '', timestamp, body),` | If the webhook is deleted between load and delivery, or the lookup returns undefined, the payload is signed with an empty key. That is a predictable signature a receiver could be tricked into accepting. It should fail the delivery rather than fall back to ''. |
| P2 | Failed-auth throttle keys on request.ip with no stated proxy handling | `const decision = options.failedAuth.take(`ip:${request.ip}`);` | Behind a reverse proxy without trustProxy, every client shares the proxy address, so 20 failures from anyone lock out the 401 path for all unauthenticated clients. With a misconfigured trustProxy, the key is spoofable. Neither the change nor its docs say which deployment is assumed. |
| nit | Stray task log committed and duplicated import | `+++ b/logs/tasks/6ffb7514-368b-49f0-92ff-596fa3ffb6d7.md
...
import { ForbiddenError, UnauthorizedError } from '../../shared/errors.js';
...
import { RateLimite` | The task prompt file is not part of the product change, and auth.ts imports from shared/errors.js twice. The `'x-permission'` lines added in the openapi files are also indented inconsistently. |

Acceptance points:

- met: F1: viewer gets 403 forbidden on every documented write, on no documented read; operator allowed (Adds `{ config: { permission: 'categories:write' } }` to PATCH/DELETE /categories/:id, `'tags:write'` to all tag writes including `/tags/:id/entries/:entryId`, `'notes:write'` to /notes and /notes/batch, and `'recurring-rules:write'` to /recurring-rules/run-due. Test 'refuses a viewer on every write route and on no read route; allows the operator' walks every route.)
- met: F1: safeguard so a route can never be open to every authenticated key by accident (`app.addHook('onRoute', requireDeclaredPermission);` throws 'must declare config.permission (a catalogue key) or config.public' and enforces `:read` for GET and `:write` otherwise. Test 'refuses to register a route that declares neither a permission nor public'.)
- met: F2: secret shown once, in single and batch create replies (`create(...): WebhookWithSecret`; `createMany` returns `WebhookWithSecret[]`; test 'shows the secret in the create replies only' asserts `/^[0-9a-f]{32}$/` on single and batch rows.)
- met: F2: no read, list or update reply, no API document part, no audit row carries it (`secret` removed from `Webhook`, from `columns` and from `toWebhook`; `"secret"` removed from the `Webhook` schema and its `required` list; the create audit uses `const { secret: _secret, ...visible } = created;`. Only rows written from now on are covered; see finding 1.)
- met: F2: POST /webhooks/:id/rotate-secret answers 200 { id, secret }; later deliveries and ping signed with the new secret, old one no longer signs (`return { id, secret };`, `findSecret(hook.id)` in `deliver`; tests 'rotates the secret...' and 'signs dispatched events with the rotated secret'.)
- met: F2: rotation is a write (viewer 403, unknown 404, malformed 400), audited without the secret, documented with its permission (`{ config: { permission: 'webhooks:write' } }`; audit action 'webhook.secret_rotated' with secret-free before/after; openapi `'x-permission': 'webhooks:write'`; test 'treats rotation as a write'.)
- met: F2: signature scheme unchanged (`signPayload(...)` is untouched; the test recomputes `sha256=` HMAC over `timestamp.body`.)
- met: F3: attachment or note with a missing entity, or the id of another type, is 400 validation_error with an issue at entityId, for every accepted type (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', message: ... }])` with a per-type `exists` map (entry/invoice/payment/counterparty for attachments; account/entry/invoice/counterparty for notes). Test loops over every type and every other type's id.)
- met: F3: a batch with one bad row writes nothing; valid entities accepted as before (The check runs inside `transaction(...)`; test 'a batch with one bad row writes nothing' asserts count 0; existing tests updated to create real entities.)
- met: F4: loadConfig exposes rateLimit.writesPerMinute / failedAuthPerMinute, defaults 120/20, rejects non-non-negative-integer naming the variable, 0 turns off (`readStrictInteger` throws `${name} must be a non-negative integer, got "${raw}"`; config tests cover 'abc', '-1', '1.5', '12abc', '1e3'.)
- met: F4: buildApp rateLimit option; without it nothing is limited and no limit header is sent (`options.rateLimit && options.rateLimit.writesPerMinute > 0` guards `registerRateLimit`; test asserts `ratelimit-limit` is undefined without the option.)
- met: F4: 429 rate_limited with retry-after; writes carry ratelimit-limit/remaining; reads never counted; one-minute windows reset (Methods default to POST/PATCH/PUT/DELETE; test shows 10 GETs leave the budget intact, then 429 with `retry-after` '60', then 201 after `clock.advance(60_000)`.)
- met: F4: write budget belongs to the key id, forged lookalike keys never spend it (`return request.apiKey ? `key:${request.apiKey.id}` : `ip:${request.ip}`;` plus a forged-key test using suffix lookalikes.)
- met: F4: failed auth (no key, unknown, revoked) throttled per address on any keyed route and never affects a valid key from the same address (The failed-auth limiter is hit only in the `catch` for `UnauthorizedError`, keyed `ip:${request.ip}`. Test mixes no key, unknown and revoked keys, then uses a valid key from the same address.)
- met: F4: /health and /openapi.json never limited (The `public` early return in the auth hook and `exempt` prefixes in the write limiter; test hits both after the failed-auth limit is exhausted.)
- met: Docs kept in step; tests added for the four findings (README, CONVENTIONS.md, ERROR_CODES.md and PERMISSIONS.md updated; new test files for permissions, webhook secret, entity existence and rate-limit config.)

Questions a reviewer would ask:

- Is there a plan to scrub secrets from audit rows that already exist? Should a migration do it, or is rotation the intended answer?
- Does POST /webhooks accept an Idempotency-Key, and if so, does the idempotency store keep and replay the create response body, secret included? That would show the secret more than once and leave it stored.
- What is the intended deployment for the failed-auth limiter: direct, or behind a proxy? Is trustProxy configured?
- Should the empty-string fallback in `deliver` fail the delivery instead of signing?
- The limiters are in-memory per process. Is single-instance deployment an accepted constraint?

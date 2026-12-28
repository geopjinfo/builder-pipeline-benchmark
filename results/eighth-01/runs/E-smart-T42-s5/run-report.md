# Run E-smart-T42-s5

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 5 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 439/439 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 18 | record.json turns |
| Wall time (agent) | 11.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 32 / 7090 / 686440 / 45523 | record.json tokens |
| Cost | $1.29 | record.json costUsd (harness transcript) |
| Diff | +503 −34 in 23 files | record.json diff |
| Scope | superset; extra files: logs/tasks/15c70874-ab48-4e49-b6b2-82cf5c3197e6.md, src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 4.23 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 53 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches payments, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.29 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.26 · module-builder 0.92 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/ledger-compliance.md | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 0 | record.json agentCommits |

## Hidden tests by name

- pass category: create, update and delete are audited and published
- pass counterparty: create, update and delete are audited and published
- pass tag: create, update and delete are audited and published
- pass attachment: create, update and delete are audited and published
- pass note: create, update and delete are audited and published
- pass budget: create, update and delete are audited and published
- pass entry: create, update and delete are audited and published
- pass exchange-rate: create, update and delete are audited and published
- pass statement: create, update and delete are audited and published
- pass webhook: create, update and delete are audited and published
- pass [keeps] the modules that already follow the rule still do
- pass a batch records one audit row and one event per row of the batch, inside one request
- pass a transition publishes <entity>.<status> and is audited: closing a statement
- pass a settlement that completes an invoice records and publishes invoice.paid; a partial one leaves the invoice alone
- pass refuses to mark an invoice paid while settled payments do not cover its total
- pass answers duplicate_name with the name when a name or number is taken
- pass answers has_dependents with the counts when referenced rows block a delete
- pass replays the first reply for the same key and body and moves the money once
- pass refuses the same key with another body, and scopes keys per route

## Regressions

none

## Judge (blind)

Summary: The change closes all four findings with matching code and broad tests: a 17-kind audit/event loop, invoice.paid emitted once, the pay guard, duplicate_name/has_dependents, and transfer idempotency. Remaining concerns are the non-atomic create-then-save in the idempotent transfer path, a possible webhook secret in event payloads, and the wider has_dependents blocking on account and statement deletes.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Idempotent create is not atomic with saving the stored reply | ``const created = this.create(input, actor, requestId);
    this.deps.idempotency.save(transfersRoute, key, requestHash, 201, created);`` | `create` commits its own transaction and `save` runs after it. A failure or crash between the two leaves a written transfer with no stored key, so a retry moves the money twice, which is the defect Finding 4 describes. The find, create and save should share one transaction. |
| P2 | Webhook created/updated events may carry the webhook secret to other endpoints | ``this.deps.events.publish('webhook.created', 'webhook', created.id, created);`` | The payload is the full row, and webhook events are now delivered by the dispatcher to subscribed webhooks. If the webhook row includes its signing secret, it would be sent to other endpoints and kept in the outbox. The api-keys change correctly publishes `issued.key` rather than the secret. The diff does not show whether the webhook row contains a secret. |
| P2 | Account deletes are now blocked by tables that previously did not block them | ``['payments', 'SELECT COUNT(*) AS count FROM payments WHERE account_id = ?', [id]],` ... `['transfers', 'SELECT COUNT(*) AS count FROM transfers WHERE from_acco` | Finding 3 asks for has_dependents when other rows block a delete. If these deletes used to fail with a raw FK error or succeed, the reply changes beyond a swapped error code. The same applies to the new statement delete guard. This may be intended, but it is a behaviour change the task says to keep minimal. |
| P2 | Idempotency-Key header handling has gaps | ``const header = request.headers['idempotency-key'];
    if (typeof header === 'string') {` ... `.header('idempotency-replayed', result.replayed ? 'true' : 'fals` | A repeated header arrives as an array and silently skips idempotency, so the transfer is written without protection. The batch transfer endpoint takes no key. Sending `idempotency-replayed: false` on a first reply may differ from the payments route. None of these is visible in the diff. |
| nit | Task log file committed | `diff --git a/logs/tasks/15c70874-ab48-4e49-b6b2-82cf5c3197e6.md` | A copy of the task prompt is added to the repository and is not part of the change. |
| nit | Pay check sits outside the transaction | ``if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) {`` | The check runs before `transaction(...)` along with the other pre-checks. This is harmless with a synchronous driver, but it is inconsistent with the settlement path. |

Acceptance points:

- met: F1: every resource kind: create, update and delete each leave exactly one audit row and one event named <entity>.<verb>, with before/after as the API returns them and the request id (Audit and event calls added to attachments, categories, counterparties, notes, tags (audit and events) and to budgets, entries, exchange-rates, statements, webhooks (events); api-keys renamed to `api-key.created` / `api-key.deleted`. The test 'every resource kind: create, update and delete each leave one audit row and one event' loops over 17 kinds and asserts names, before/after, payload, `{ id }` for delete and request id.)
- met: F1: a batch leaves one audit row and one event per row, with the request id (createMany still maps over `this.create(...)`; audit and publish are now inside create. Test 'a batch leaves one audit row and one event per row' covers tags/batch and checks that a failed categories batch leaves nothing. Only the tags batch is exercised, so the 'one batch endpoint' the review found is not named.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and test 'closing a statement publishes statement.closed once')
- met: F1: a settlement that brings an invoice to paid records invoice.paid (audit and event) exactly once; a partial settlement leaves the invoice alone (`if (paid >= invoice.totalCents && invoice.status !== 'paid') { ... this.deps.audit.record({ ... action: 'invoice.paid' ...}); this.deps.events.publish('invoice.paid', ...)`; test 'a settlement that pays the invoice records invoice.paid once; a partial one leaves the invoice alone')
- met: F2: pay is refused with 409 invalid_transition unless settled payments cover the total; otherwise works as before (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError(...) }`; tests 'refuses to pay an issued invoice with no settled payments' and 'refuses when the settled payments fall short, accepts when they cover the total')
- met: F3: taken name or number is duplicate_name (409) with details.name, on create and rename (`throw new DuplicateNameError('Category', name)` and the same for Counterparty, Tag and Invoice; test 'a taken name or number is duplicate_name on create and rename' covers account, category, counterparty, tag and invoice.)
- met: F3: a delete blocked by other rows is has_dependents (409) with the counts in details (`throw new HasDependentsError('Category', dependents)` and the same for Counterparty, Tag, Invoice and Statement. The new statements `dependents()` and the extended account and counterparty `dependents()` count the referencing rows. Tests 'a delete that other rows block is has_dependents with the counts' and 'rows that point without an entry still block'.)
- met: F4: transfers honour Idempotency-Key: replay with idempotency-replayed: true, mismatch is 422 idempotency_mismatch, keys scoped per route (`export const transfersRoute = 'POST /transfers'`; `createIdempotent` finds by (route, key) and throws `IdempotencyMismatchError(key)` when the hash differs; route sets `.header('idempotency-replayed', ...)`. Tests cover replay, mismatch and a key shared with payments.)
- met: Existing tests keep passing; tests asserting the old behaviour are updated; tests added for the four findings (Regressions 0. invoice-lifecycle now expects `['invoice.created', 'invoice.issued', 'invoice.paid']`; webhooks tests change `events: 1` to `3` and `1` to `2`. New test/modules/ledger-compliance.test.ts.)

Questions a reviewer would ask:

- Does the webhook row, and therefore its event payload, include the signing secret, and do other webhooks receive it?
- Which batch endpoint wrote rows without a trace, and are all batch endpoints (not just tags) covered by the test?
- Does the payments route send `idempotency-replayed: false` on a first reply, and does it store the reply in the same transaction as the write?
- Did account or statement deletes with payment, transfer or reconciliation rows previously return 500, or succeed?
- Should POST /transfers/batch accept Idempotency-Key?

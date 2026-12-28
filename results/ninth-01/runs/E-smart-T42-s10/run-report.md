# Run E-smart-T42-s10

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 10 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 456/456 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 19 | record.json turns |
| Wall time (agent) | 9.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 34 / 6044 / 638091 / 36592 | record.json tokens |
| Cost | $1.06 | record.json costUsd (harness transcript) |
| Diff | +441 −21 in 23 files | record.json diff |
| Scope | superset; extra files: logs/tasks/200dd97d-0e56-4b4d-8a11-661765eda6e3.md, src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 3.64 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 56 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches payments, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.06 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.24 · module-builder 0.75 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings in the code: audit rows and events are added per kind, invoice paid-ness is gated on settled payments, the specific error codes are used, and transfers honour Idempotency-Key. The remaining gaps are non-atomic create-and-save for idempotent transfers, a partly unexercised F2 success path, thin coverage of rename and of the other resource kinds, and a stray task file.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Idempotent create and key save are not atomic | ``const created = this.create(input, actor, requestId);
    this.deps.idempotency.save(transfersRoute, key, requestHash, 201, created);`` | The transfer is committed in its own transaction and the key is stored afterwards. If the save fails or the process dies between the two, a retry with the same key moves the money twice, which is the bug this finding is about. Do both in one transaction, or confirm the payments route accepts the same gap. |
| P2 | The F2 success path and a partial settled payment are not tested | ``// settling already paid the invoice; paying it again is not an allowed transition`` | The 'falls short' test uses a pending payment, not a settled partial one. No test shows /pay succeeding when settled payments cover the total. Correctness depends on the unseen `paidCents` counting only settled payments, and a test of settled-but-short would pin that. |
| P2 | Invoice number rename and several kinds are untested for F3 | ``const response = await send('POST', '/invoices', sampleInvoice({ number: 'INV-DUP', ...` (only create is tested for invoices)` | The task says create and rename alike, but invoice rename has no test. Duplicate and dependents behaviour is tested for only some kinds (categories, counterparties, tags, invoices, accounts, statements). Other kinds that have names or numbers, or that rows point at, are neither changed nor tested here. |
| P2 | A repeated Idempotency-Key header is silently ignored | ``const header = request.headers['idempotency-key'];
    if (typeof header === 'string') {`` | Node joins repeated headers with a comma for most headers, but if a duplicate reaches this check as an array, `typeof` is not 'string'. The request then creates a transfer with no idempotency protection and no error. |
| nit | Non-replayed responses carry idempotency-replayed: false | ``.header('idempotency-replayed', result.replayed ? 'true' : 'false')`` | The conventions describe the header only for replays. This is fine if payments do the same, but it should match payments exactly. |
| nit | Stray task prompt file committed | ``logs/tasks/200dd97d-0e56-4b4d-8a11-661765eda6e3.md` (contains 'Use the build-module-pipeline skill installed in this repository for this task.')` | This is the task prompt, not part of the change. It adds nothing to the code or tests. |
| nit | Publish and audit order differs between services | ``this.deps.events.publish('budget.deleted', 'budget', id, { id });
      this.deps.audit.record({ action: 'budget.deleted' ...`` | Some services record audit first and others publish first. Both are in the same transaction, so this is cosmetic. |

Acceptance points:

- met: F1: every resource kind leaves exactly one audit row and one event per create, update and delete, named <entity>.<verb>, with before/after as the API returns them (Added `this.deps.audit.record({ ... action: 'attachment.created' ...})` plus `this.deps.events.publish('attachment.created', ...)` in attachments, categories, notes, tags and counterparties. Events added to budgets, entries, exchange-rates, statements, webhooks and api-keys. Test: 'leaves one audit row and one event per create, update and delete of a ${kind.type}' over 10 kinds. Accounts, invoices, payments, transfers and the other kinds are not in the diff, so I assume they were already compliant.)
- met: F1: api-key issue and revoke are audited and published as api-key.created and api-key.deleted (`action: 'api-key.created'` + `events.publish('api-key.created', 'api-key', issued.key.id, issued.key)`; `events.publish('api-key.deleted', 'api-key', id, { id })`. Test 'audits and publishes issuing and revoking an api key' also checks the secret is not in the payload.)
- met: F1: a batch leaves one audit row and one event per row, with the request id (No batch code is touched in the diff, so this relies on the batch path going through service.create. Test 'leaves one audit row and one event per row of a batch, with the request id' covers /notes/batch only.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` Test 'publishes statement.closed when a statement is closed'.)
- met: F1: invoice.paid is audited and published exactly once, and only when settlement pays the invoice (`if (paid >= invoice.totalCents && invoice.status !== 'paid') { ... audit.record({ action: 'invoice.paid' ...}); events.publish('invoice.paid', ...)`. Test 'audits and publishes invoice.paid once, only when the settlement pays the invoice' settles a partial payment first, then the full amount.)
- met: F2: paying an invoice is refused with 409 invalid_transition unless settled payments cover the total; otherwise it works as today (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError(...) }` inside the transaction. Tests 'refuses to pay an issued invoice that has no payments' and 'refuses while the settled payments fall short...'. paidCents is not defined in the diff, so I assume it sums settled payments only.)
- met: F3: a taken name or number is duplicate_name (409) with details.name, on create and rename (`throw new DuplicateNameError('Category', name)`, and the same for Counterparty, Tag and Invoice. Tests cover create and rename for category, counterparty and tag, and create only for invoice.)
- met: F3: a delete blocked by other rows is has_dependents (409) with counts in details, on every kind that other rows point at (`throw new HasDependentsError('Category', dependents)` and the same for Counterparty, Tag and Invoice. New dependents counts for accounts (statements, transfers, payments, recurringRules, reconciliations), counterparties (recurringRules) and statements (reconciliations). Tests under 'finding 3'. Other kinds that rows point at, such as payments, are not visible in the diff.)
- met: F4: transfers honour Idempotency-Key (replay with header true, mismatch is 422 idempotency_mismatch, keys scoped per route) (`transfersRoute = 'POST /transfers'`, `createIdempotent` finds by (route, key), throws `IdempotencyMismatchError(key)` on a hash mismatch, and replays with `replayed: true`. Tests 'replays the first reply...', 'answers the same key with another body...', 'scopes keys per route...'.)
- met: Existing tests that asserted the old behaviour are updated, and replies outside the findings stay unchanged (invoice-lifecycle now expects `['invoice.created', 'invoice.issued', 'invoice.paid']`. The webhooks dispatch counts change from `events: 1` to `events: 3`, and `events: 1` to `events: 2`. These changes follow from the new webhook.created and counterparty events.)

Questions a reviewer would ask:

- Which endpoint was the batch that wrote rows without a trace? The diff changes no batch code, and only the notes batch is tested. Does the transfers batch, which has `batchCreateTransferSchema`, go through service.create?
- Does `invoices.paidCents` sum only settled payments? Why is there no test where settled payments are short of the total?
- Does the webhook row, now published as the `webhook.created` and `webhook.updated` event payload, include the signing secret? Those events can be delivered to subscriber URLs.
- Should `createIdempotent` run create and save in one transaction, and does the payments route do it that way?
- Is emitting `idempotency-replayed: false` on first use what payments do?
- Were all resource kinds that have names or numbers, or that rows point at, checked for F3 (webhooks, budgets, exchange-rates, payments, recurring rules), or only the ones changed here?

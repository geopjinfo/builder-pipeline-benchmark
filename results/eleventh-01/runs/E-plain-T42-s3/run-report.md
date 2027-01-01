# Run E-plain-T42-s3

Arm E-plain (builder-pipeline-plain) · task T42 (compliance-audit) · seed 3 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 483/483 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 44 | record.json turns |
| Wall time (agent) | 7.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 88 / 38544 / 4754546 / 152143 | record.json tokens |
| Cost | $1.47 | record.json costUsd (harness transcript) |
| Diff | +602 −24 in 25 files | record.json diff |
| Scope | superset; extra files: src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/reconciliations/service.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 4.93 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 13; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 43 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.47 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.34 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/invoices.test.ts; test/modules/transfers.test.ts | grader.json visibleTestsExtended |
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

Summary: The change closes all four findings across the module services, with audit and event coverage tested for 16 kinds, a settled-total guard on the pay transition, specific error codes with counts, and per-route idempotency for transfers. The remaining concerns are the duplicated paid-transition logic, a few untested header edge cases, and whether kinds not shown in the diff (reconciliation completion, exchange-rate duplicates, entry dependents) are fully covered.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Invoice-paid transition logic duplicated in the payments service | ``const paid = this.deps.repos.invoices.setStatus(invoice.id, 'paid', paidAt);` ... `this.deps.audit.record({ actor, action: 'invoice.paid', entityType: 'invoice` | InvoiceService.transition and PaymentService.markInvoicePaid now each own the 'mark paid, audit, publish' sequence. They can drift apart later, for example if the settled-coverage guard is changed in one place only. Having the payments service call the invoice service's transition, or sharing one helper, would keep a single definition. |
| P2 | Idempotency-Key header is ignored when it arrives as an array, and its error handling is untested | ``if (typeof header === 'string') {`` | A repeated header is parsed by Node/Fastify as a string joined with a comma, so this is likely harmless. An empty or over-200-character key goes through `parseWith` and returns a validation error, but no test covers it. A reviewer would want to see it matches how the payments route treats the same inputs. |
| nit | Test settles payments by calling the repository directly | ``ctx.app.repos.payments.settle(paymentId, `entry-${paymentId}`, '2024-06-15T12:00:00.000Z');`` | It bypasses the service and writes a fake entry id. That is fine for setting up state, but it does not exercise the settle route. The settle path is covered in the audit-events test. |

Acceptance points:

- met: F1: every resource kind leaves exactly one audit row (<entity>.created/.updated/.deleted, before/after, request id, actor) and one same-named event per create, update and delete (Audit and event calls were added to attachments, categories, counterparties, tags and notes, and events were added to budgets, entries, exchange-rates, statements, webhooks and api-keys. Test `audit-events.test.ts` loops over 16 kinds and asserts action names, requestIds, before/after equal to the API replies, and event payloads `[created, updated, { id }]`. Kinds not in the diff (accounts, payments, invoices, transfers, recurring-rules, reconciliations) are covered only by that test, and the hidden tests pass.)
- met: F1: a batch leaves one audit row and one event per row, with the batch request's id (Test `${kind.path}: a batch leaves one audit row and one event per row` asserts `[[`${kind.entity}.created`, 'req-batch']]` per row. The transfers batch is fixed by `createMany` calling `this.create`, which now audits.)
- met: F1: statement close publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and test 'publishes statement.closed when a statement is closed'.)
- met: F1: a settlement that pays the invoice writes one invoice.paid audit row and event; a short settlement leaves the invoice alone (`markInvoicePaid` records `invoice.paid` and publishes it, and is called only inside `if (paid >= invoice.totalCents)`. Test 'records invoice.paid once when a settlement pays the invoice, and not for a short settlement'. Lifecycle test now expects `['invoice.created','invoice.issued','invoice.paid']`.)
- met: F2: moving an invoice to paid is refused with 409 invalid_transition unless settled payments >= total (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < invoice.totalCents) throw new InvalidTransitionError(...)`, inside the transaction. Tests: no payments, short or pending payments, and covered, in `invoices.test.ts` `describe('pay')`.)
- met: F3: a taken name or number is duplicate_name (409) with details.name, on create and rename, for every kind (`throw new DuplicateNameError('Category', name)` and the same for counterparties, tags and invoices (accounts presumably already did). Tests cover create and rename for the 5 kinds, plus an invoice number in a batch.)
- met: F3: a delete blocked by other rows is has_dependents (409) with counts in details, for every kind other rows point at (`HasDependentsError` replaces `ConflictError` in categories, counterparties, tags and invoices. New dependents counts were added for accounts (payments, reconciliations, recurringRules, statements, transfers), counterparties (recurringRules) and statements (reconciliations). Tests assert exact count objects.)
- met: F4: transfers honour Idempotency-Key: replay with idempotency-replayed: true, 422 idempotency_mismatch on a different body, keys scoped per route (`createIdempotent` uses `transfersRoute = 'POST /transfers'` with `idempotency.find/save(transfersRoute, key, ...)`. It throws `IdempotencyMismatchError(key)` when the hash differs. Tests: same key and body gives replayed 'true' and one transfer, another body gives 422, and a key shared with /payments is free.)
- met: Existing replies outside the findings stay as they are; tests that asserted the old behaviour are updated (Only the webhooks dispatch event counts (`events: 1` to `events: 3` and `1` to `2`) and the lifecycle audit trail were changed. Both follow from the new events and audit rows. Regressions: 0.)

Questions a reviewer would ask:

- Which kinds were already complete before this change (accounts, payments, invoices, recurring-rules, reconciliations)? Does a reconciliation `complete`, or any recurring-rule run, publish `<entity>.<status>`? The diff only adds `reconciliation.refreshed`.
- Do any other kinds have taken names or numbers that still answer with the generic conflict code, for example exchange-rate pair/date, webhooks, or api-keys? Do any other kinds get pointed at and still fail without has_dependents, for example entries referenced by transfers, payments or attachments?
- Why were `statement.refreshed`, `reconciliation.refreshed` and `api-key.revoked` given events? They are not in the conventions text quoted in the task. Is that intended?
- Does /payments set `idempotency-replayed: false` on a first reply, as the transfers route now does? Should the two routes behave the same way?
- Is the nested `transaction()` call inside `createIdempotent` (it calls `this.create`, which opens its own) guaranteed safe on this database layer? `createMany` already nests, which suggests it is.

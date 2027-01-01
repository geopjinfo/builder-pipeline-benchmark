# Run E-T42-s4

Arm E (builder-pipeline) · task T42 (compliance-audit) · seed 4 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 458/458 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 36 | record.json turns |
| Wall time (agent) | 6.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 68 / 28182 / 3379225 / 127477 | record.json tokens |
| Cost | $1.13 | record.json costUsd (harness transcript) |
| Diff | +441 −21 in 22 files | record.json diff |
| Scope | superset; extra files: src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/reconciliations/service.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 3.64 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 9; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 34 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.13 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.00 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with consistent per-entity audit and event calls, a settled-sum guard on the pay transition, catalogue errors with dependents counts, and route-scoped idempotency for transfers; the test suite is broad. Remaining gaps are a possible repeated invoice.paid on an already paid invoice, an untested success path for the pay endpoint, and unconfirmed coverage of the other kinds with names or numbers.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | invoice.paid can be emitted again if a later settlement lands on an already paid invoice | ``if (paid >= invoice.totalCents) {
        const paidInvoice = this.deps.repos.invoices.setStatus(invoice.id, 'paid', now);` ... `this.deps.events.publish('invo` | The condition looks only at the settled sum, not at the invoice's current status. If a second payment can be created and settled against an invoice that is already paid (overpayment, or a payment created before the invoice was paid), every such settlement writes another invoice.paid audit row and event, and overwrites paidAt. The task says `invoice.paid` appears exactly once. I cannot see from the diff whether payment creation blocks this. |
| P2 | The success path of POST /invoices/:id/pay is not tested | ``// settle through the service without the automatic paid step is not possible; settle marks it paid already` ... `assert.equal(invoiceNow.status, 'paid');`` | The test named 'accepts pay when the settled payments cover the total' never calls the pay endpoint. It checks that settle auto-pays. The requirement 'with enough settled payments it works as today' is therefore unverified. The `again` call in the first test fails on state, not on the new sum check. |
| nit | Conditional assertion in the idempotency test | ``if (balance.statusCode === 200) assert.equal(balance.json().balanceCents, -700);`` | If the balance route is absent or returns another status, the check silently passes. The list-count assertion does cover the single write. |
| nit | Test title claims more than the test checks; messy test setup | ``it('an account that only a transfer or a payment points at cannot be deleted either'` ... `(await import('../helpers.js')).sampleInvoice(...)`` | Only the transfer case is tested. A dynamic import is used where a static import exists, and the `cases` tuples carry unused fields. |
| nit | Import placed mid-block and header schema defined with no spacing in routes.ts | ``import { z } from 'zod';
import { batchCreateTransferSchema, ...` / `const idempotencyHeaderSchema = z.string().trim().min(1).max(200);
export function registe` | Style only. The header schema likely duplicates the one the payments route already uses and could be shared. |

Acceptance points:

- met: F1: every resource kind leaves exactly one audit row and one event named <entity>.created/.updated/.deleted on create, update and delete (Audit and publish calls added for attachment, category, tag and note, which had no audit row. Publish calls added for api-key, budget, entry, exchange-rate, statement and webhook, which had audit but no events. Counterparty gets audit rows next to its existing events. Covered by the 16-kind loop in test/modules/compliance.test.ts. The diff does not show account, invoice, payment, reconciliation, recurring-rule and transfer update/delete, so I assume they were already compliant.)
- met: F1: before/after are the rows as the API returns them, and audit and event carry the request id (The transfer audit and event moved after link: `this.deps.audit.record({ ..., entityId: linked.id, after: linked, requestId })`, so the audited row matches the API reply. The test compares `audit[0].after` and `events[0].payload` to the GET body.)
- met: F1: a batch leaves one audit row and one event per row, with the request id (Tests for tags, categories and accounts batch endpoints assert one audit row and one event per row and `requestId === x-request-id`. The batch endpoint that wrote without a trace is fixed through the per-entity create changes. The diff does not show the batch code itself. Transfer createMany reuses `create`, which audits.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and the test 'closing a statement publishes statement.closed'.)
- met: F1: a settlement that pays the invoice records invoice.paid once (audit and event); a short settlement leaves the invoice alone (`this.deps.audit.record({ actor, action: 'invoice.paid', ... })` and `this.deps.events.publish('invoice.paid', ...)` inside `if (paid >= invoice.totalCents)`. Test 'a settlement that pays the invoice records invoice.paid once...'. The invoice-lifecycle test is updated to `['invoice.created', 'invoice.issued', 'invoice.paid']`.)
- met: F2: pay is refused with 409 invalid_transition unless settled payments sum to at least the total; with enough it works as today (`if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) { throw new InvalidTransitionError(...) }`. Refusals are tested with no payments, with an unsettled payment, and with a partial settlement. The success path through POST /invoices/:id/pay is not exercised by a test.)
- met: F3: taken name or number is duplicate_name (409) with details.name, on create and rename, on every kind with names or numbers (`throw new DuplicateNameError('Category', name)` in category, counterparty, tag and `DuplicateNameError('Invoice', number)` in invoice. The test covers rename for categories, counterparties, tags and accounts, create for categories and invoices. I cannot confirm from the diff that no other kind with a name or number (e.g. webhooks, budgets, exchange-rates, recurring rules) still uses ConflictError.)
- met: F3: delete blocked by other rows is has_dependents (409) with counts in details, on every kind that other rows point at (`throw new HasDependentsError('Category'|'Counterparty'|'Tag'|'Invoice'|'Statement', dependents)`. Added dependents queries for account (statements, payments, reconciliations, recurringRules, transfers), counterparty (recurringRules) and statement (reconciliations). Test 'a delete other rows block is has_dependents with the counts'.)
- met: F4: transfers honour Idempotency-Key: replay with idempotency-replayed: true, 422 idempotency_mismatch for another body, keys scoped per route (`createIdempotent` uses `transfersRoute = 'POST /transfers'` for `find` and `save`, throws `IdempotencyMismatchError(key)` on a hash mismatch, and the route sets `.header('idempotency-replayed', result.replayed ? 'true' : 'false')`. Tests cover replay with a single write, mismatch, a key shared with the payments route, and no header leaving behaviour unchanged.)
- met: Existing tests stay green; tests asserting the old behaviour are updated; tests added for the four findings (Hidden tests 19/19, regressions 0, typecheck true. invoice-lifecycle and webhooks dispatch counts are updated (`events: 3`, `events: 2`). New test/modules/compliance.test.ts covers all four findings.)

Questions a reviewer would ask:

- Can a payment be created or settled against an invoice that is already paid? If so, how is a second invoice.paid audit row and event prevented?
- Which kinds besides categories, counterparties, tags, invoices and accounts have a unique name or number (webhooks, budgets, exchange-rates, recurring rules, api-keys)? Do any of them still throw ConflictError on a taken name?
- Which batch endpoint was writing rows with no trace, and how does it now reach the audit and event code? Is the fix in the shared create path or in the batch handler?
- Does the payments route return `idempotency-replayed: false` on a first reply, as transfers now do? If it omits the header on a first reply, the two routes now differ.
- Is a status of `paid` reachable for an invoice through POST /invoices/:id/pay at all now, given that settle marks the invoice paid first? If not, is the check in `setStatus` a guard for manual or legacy cases only?

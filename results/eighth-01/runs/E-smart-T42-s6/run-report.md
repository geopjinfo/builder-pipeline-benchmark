# Run E-smart-T42-s6

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 6 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 445/445 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 14 | record.json turns |
| Wall time (agent) | 10.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 26 / 5354 / 447075 / 33194 | record.json tokens |
| Cost | $1.14 | record.json costUsd (harness transcript) |
| Diff | +517 −21 in 25 files | record.json diff |
| Scope | superset; extra files: logs/tasks/fa66d083-a873-4af5-a2e3-f0e1e0b42dca.md, src/modules/accounts/repository.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 4.24 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 55 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches payments, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.14 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.19 · module-builder 0.87 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings across the affected modules with matching tests, and the existing tests that asserted the old behaviour were updated. The main gaps are that no batch code change is visible, a re-settle could emit invoice.paid twice, and the idempotent create does not save the key atomically.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | invoice.paid can be re-emitted when a payment settles on an already paid invoice | ``if (paid >= invoice.totalCents) {
        const paidInvoice = this.deps.repos.invoices.setStatus(invoice.id, 'paid', now);` ... `this.deps.events.publish('invo` | The block runs whenever the settled sum reaches the total and does not check that the invoice is not already paid. If a second pending payment on the same invoice settles after the invoice is already paid, this would write a second invoice.paid audit row and event and overwrite paidAt. The task asks that invoice.paid appear exactly once. Whether this is reachable depends on whether settle rejects payments for a paid invoice, which the diff does not show, and no test covers it. |
| P2 | Idempotent create is not atomic with saving the key | ``const created = this.create(input, actor, requestId);
    this.deps.idempotency.save(transfersRoute, key, requestHash, 201, created);`` | create commits its own transaction and the key is saved afterwards, outside it. If save fails, the transfer exists with no stored key and a retry moves the money again, which is the defect being closed. Putting both in one transaction would close this gap. |
| nit | Refusal for unpaid invoice reuses the generic transition error | ``if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) {
      throw new InvalidTransitionError('Invoice', existing.` | The reply is the code the task asks for, but the message reads as if issued -> paid were not allowed, which is misleading. The cause (settled payments below the total) is not in the message or details. |
| nit | Duplicated header schema and stray task log committed | ``const idempotencyHeaderSchema = z.string().trim().min(1).max(200);` and `logs/tasks/fa66d083-a873-4af5-a2e3-f0e1e0b42dca.md`` | The header schema is likely duplicated from the payments route rather than shared, and `import { z } from 'zod'` sits after local imports. The added task-log file is not part of the service change. |
| nit | Test mixes two cases | ``it('tag on an entry', async () => {` ... `await blocked(`/accounts/${own.accountId}`, { entries: 1 });`` | The test named for tags also asserts the account case, which makes a failure harder to diagnose. Invoice rename to a taken number is also left untested. |

Acceptance points:

- met: F1: create, update and delete of every resource kind leave exactly one audit row and one event named <entity>.created/updated/deleted, with before/after and payload as specified (Audit and/or publish calls added for attachment, budget, category, counterparty, entry, exchange-rate, note, statement, tag and webhook, e.g. `this.deps.events.publish('budget.created', 'budget', created.id, created);` and `this.deps.events.publish('tag.deleted', 'tag', id, { id });`. Test 'every resource kind: create, update and delete leave one audit row and one event each' covers 16 kinds. Account, invoice, payment, reconciliation and recurring-rule are covered by that test but have no hunks in this diff, so their services were presumably already complete.)
- met: F1: a batch leaves one audit row and one event per row with the request id of the request (Test 'every resource kind: a batch leaves one audit row and one event per row with the request id'. No hunk touches any batch method or route, so the 'batch endpoint that writes rows without a trace' is not visible as fixed. It is only implied that batches route through the per-kind create methods that were patched.)
- met: F1: audit `after` is the row as the API returns it (transfer) (`this.deps.audit.record({ ..., action: 'transfer.created', ..., after: linked, requestId });` is moved after `this.deps.repos.transfers.link(...)`, so the audit row and event carry the linked row rather than the pre-link row.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and test 'closing a statement publishes statement.closed'.)
- met: F1: settlement that completes an invoice writes one invoice.paid audit row and event; a short settlement leaves the invoice alone (`this.deps.audit.record({ actor, action: 'invoice.paid', ... before: invoice, after: paidInvoice, requestId });` and `this.deps.events.publish('invoice.paid', 'invoice', invoice.id, paidInvoice);` inside `if (paid >= invoice.totalCents)`. Test 'a settlement that pays the invoice records invoice.paid once; a short one leaves the invoice alone'.)
- met: F2: moving an invoice to paid is refused with 409 invalid_transition unless settled payments >= total (`if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }`. Tests in invoice-pay.test.ts cover no payments, a short settled sum with a pending payment ignored, and success once the sum is enough.)
- met: F3: a taken name or number is duplicate_name (409) with details.name, on create and rename, on every kind with names or numbers (`throw new DuplicateNameError('Category', name);` and the same for Counterparty, Tag and Invoice. Test 'a taken name is duplicate_name on create and on rename' covers four kinds, and '/invoices: a taken number is duplicate_name' covers create. Invoice rename is not tested.)
- met: F3: a delete blocked by referencing rows is has_dependents (409) with counts in details, on every kind that other rows point at (`throw new HasDependentsError('Tag', dependents);` and the same for Category, Counterparty, Invoice and Statement. `dependents()` is extended for accounts (transfers, statements, reconciliations, recurringRules, payments) and counterparties (recurringRules), and is new for statements. error-codes.test.ts covers each. Other possibly referenced kinds, such as entries linked to a transfer, are not examined.)
- met: F4: transfers honour Idempotency-Key: replay with idempotency-replayed: true, mismatch -> 422 idempotency_mismatch, keys scoped per route (`export const transfersRoute = 'POST /transfers';`, `this.deps.idempotency.find(transfersRoute, key)`, `throw new IdempotencyMismatchError(key);`, and `.header('idempotency-replayed', result.replayed ? 'true' : 'false')`. Three tests in transfer-idempotency.test.ts cover replay with a single write, mismatch, and a key shared with the payments route.)
- met: Existing tests that asserted the old behaviour are updated; tests are added for all four findings (invoice-lifecycle expects `['invoice.created', 'invoice.issued', 'invoice.paid']`; webhooks dispatch counts updated to `events: 3` and `events: 2`; four new files under test/compliance/.)

Questions a reviewer would ask:

- [object Object]
- [object Object]
- [object Object]
- [object Object]
- [object Object]
- [object Object]

# Run E-smart-T42-s8

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 8 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 481/481 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 13 | record.json turns |
| Wall time (agent) | 8.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 24 / 4953 / 423902 / 35396 | record.json tokens |
| Cost | $1.16 | record.json costUsd (harness transcript) |
| Diff | +533 −28 in 23 files | record.json diff |
| Scope | superset; extra files: logs/tasks/bd945a37-6e83-455d-966e-7f3d8aaabd81.md, src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 4.42 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 13; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 55 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour: the list is the plan, no planner; touches 15 modules | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.16 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.19 · module-builder 0.89 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/compliance.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings: it adds audit rows and events across the resource kinds, refuses paying an invoice without enough settled payments, switches to `duplicate_name` and `has_dependents`, and makes transfers idempotent per route. Hidden tests pass with no regressions, and the added tests cover each finding. The remaining risks are a possible duplicate `invoice.paid` on overpay, the batch transfer route being left outside idempotency, and unverified completeness of the dependents lists.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | invoice.paid may be audited and published again when a further payment settles on an already-paid invoice | `const paid = this.deps.repos.payments.sumForInvoice(invoice.id, 'settled');
      if (paid >= invoice.totalCents) {
        const paidInvoice = this.deps.repos.` | The condition does not check that the invoice is not already paid. If two pending payments are each at least the total (overpay), or the invoice was paid through the pay request, a later settlement passes the condition again and writes a second `invoice.paid` audit row and event. The task requires `invoice.paid` exactly once. The test only covers 1000+1000 against a 2000 total, so this path is untested. This may be guarded earlier in `settle`, outside the diff. |
| P2 | Batch transfer creation has no idempotency handling | `createMany(inputs: CreateTransferInput[], actor: Actor, requestId: string \| null): Transfer[] {
    return transaction(this.deps.db, () => inputs.map((input) =` | The conventions say every money-moving create accepts the key. The batch route still moves money on every retry. The task text only names the single create, so this is a judgement call, but the retry hazard is the same. |
| P2 | Dependents coverage is extended case by case, with no check that the list is complete | `const transfers = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM transfers WHERE from_account_id = ? OR to_account_id = ?', [id, id]);` | The change adds dependents for accounts, statements and counterparties. Entries are also pointed at by transfers (debit/credit entry ids), and the entries service delete is untouched. The diff does not show that every referencing table is covered, so some blocked deletes may still produce a generic error or a FK failure. |
| nit | Task prompt file committed into the repository | `diff --git a/logs/tasks/bd945a37-6e83-455d-966e-7f3d8aaabd81.md ... +Use the build-module-pipeline skill installed in this repository for this task.` | It is not part of the service change and is noise in the review. |
| nit | Import placement | `import { z } from 'zod';
 import { batchCreateTransferSchema, ...` | The zod import sits between local imports. `transfersRoute` is declared glued to the import block. |

Acceptance points:

- met: Every resource kind: create, update and delete each leave exactly one audit row (`<entity>.created|updated|deleted`, before/after as the API returns them) and exactly one event of the same name (Events added to budget, entry, exchange-rate, webhook, statement, api-key; audit and events added to attachment, category, note, tag; audit added to counterparty. Test loop `${kind.entity}: create, update and delete each leave one audit row and one event` runs over 17 kinds and asserts before, after, payload `{ id }` and request id. Hidden tests 19/19.)
- met: A batch leaves one audit row and one event per row, with the request id of the request (`createMany` calls `this.create` per row, and `create` now audits and publishes after `link`. Test `${kind.entity}: a batch leaves one audit row and one event per row` checks `requestId`, `after` and payload for each row.)
- met: Closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and test `closing a statement publishes statement.closed`.)
- met: A settlement that brings an invoice to paid audits and publishes invoice.paid once; a short settlement leaves the invoice alone (`this.deps.audit.record({ ... action: 'invoice.paid' ... before: invoice, after: paidInvoice ...}); this.deps.events.publish('invoice.paid', ...)`. Test `settling the last payment audits and publishes invoice.paid once; a short settlement leaves the invoice alone`. Only the 1000+1000=2000 case is covered; see the overpay finding.)
- met: The pay request is refused with 409 invalid_transition unless settled payments sum to at least the total (`if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }`. Tests: `refuses an issued invoice with no payments...`, `refuses when only pending or short settled payments exist`, `works when the settled payments reach the total`.)
- met: A taken name or number is duplicate_name (409) with details.name, on create and rename, on every kind that has names or numbers (`throw new DuplicateNameError('Category', name)` and the same in counterparties, tags and invoices (`DuplicateNameError('Invoice', number)`). Test `${kind.path}: a taken ${kind.field} is duplicate_name on create and on rename`. Accounts already did this.)
- met: A delete blocked by other rows is has_dependents (409) with counts of referencing rows in details (`throw new HasDependentsError('Category', dependents)` and the same in counterparties, tags, invoices, statements. New `dependents()` on statements. Account dependents now count statements, reconciliations, recurringRules, transfers, payments. Counterparty dependents now count recurringRules. Tests under `compliance: the specific error codes`.)
- met: Transfers honour Idempotency-Key: replay with `idempotency-replayed: true`, same key with another body is idempotency_mismatch (422) (`createIdempotent` finds the stored row and throws `IdempotencyMismatchError(key)` on a hash difference, otherwise returns `replayed: true`. Tests `replays the first reply...` and `answers the same key with another body as idempotency_mismatch`.)
- met: Keys are scoped per route (a payments key is free on transfers) (`export const transfersRoute = 'POST /transfers'` is passed to `find` and `save`. Test `scopes keys per route: a payments key is free on transfers`.)
- met: Existing tests keep passing; tests asserting old behaviour are updated; tests added for the four findings (invoice-lifecycle trail now `['invoice.created', 'invoice.issued', 'invoice.paid']`. Webhook dispatch counts changed from 1 to 3 and 1 to 2. New test/modules/compliance.test.ts. 0 regressions.)

Questions a reviewer would ask:

- Does `settle` guard against an invoice that is already paid, so `invoice.paid` cannot be written twice on overpay or after the pay request?
- Should POST /transfers/batch honour Idempotency-Key, given the conventions say every money-moving create does?
- Does the payments route also send `idempotency-replayed: false` on the first reply, as the transfers route now does, or does it omit the header?
- Were all tables with FKs to accounts, entries and other kinds checked when extending `dependents`, or only those the review hit?
- Why were the api-key audit actions renamed from `api-key.issued` and `api-key.revoked`? Does anything read the old names?

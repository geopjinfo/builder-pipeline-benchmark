# Run B-T42-s1

Arm B (plain) · task T42 (compliance-audit) · seed 1 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 475/475 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 32 | record.json turns |
| Wall time (agent) | 5.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 62 / 25153 / 2307365 / 105614 | record.json tokens |
| Cost | $0.90 | record.json costUsd (harness transcript) |
| Diff | +456 −22 in 22 files | record.json diff |
| Scope | superset; extra files: src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 3.76 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 13; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 31 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.90 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.74 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close compliance findings: audit/events, paid check, specific errors, transfer idempotency | record.json agentCommits |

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

Summary: The change closes all four findings: audit rows and events were added across the services, invoice payment is refused without enough settled payments, duplicate_name and has_dependents are used, and transfers honour Idempotency-Key with per-route scoping. The new tests are broad and the hidden tests pass, but the change adds an unrequested 'issued' guard on settlement, publishes a non-row payload for api-key revocation, and leaves the coverage of other named or referenced kinds unclear.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Settlement now only marks an invoice paid when its status is 'issued' | `-      if (paid >= invoice.totalCents) {
-        this.deps.repos.invoices.setStatus(invoice.id, 'paid', now);
+      if (invoice.status === 'issued' && paid >=` | The task asked for an audit row and event on this path and for short settlements to leave the invoice alone. It did not ask to change which statuses can be auto-paid. If an invoice in another status (an overdue state, say, or a draft that accepted a payment) is fully settled, it used to become paid and now silently stays as it was, with no audit row. The diff does not show whether such a state can reach this code. |
| P2 | api-key.revoked event payload is `{ id }` although revoke is not a delete | `this.deps.events.publish('api-key.revoked', 'api-key', id, { id });` | The conventions give `{ id }` as the payload for a delete only. Revocation is a status transition, so the payload should be the row, as with `statement.${to}`. The audit row for the same action also records only `before`. api-keys is also missing from the kinds loop in audit-and-events.test.ts, so issue and revoke are untested. |
| P2 | Coverage gaps in the duplicate_name and has_dependents tests | `const named = [
    { path: 'accounts', field: 'name', sample: sampleAccount },
    { path: 'categories', ...` | The task says 'every resource kind that has names or numbers, or that other rows point at'. The tests cover four named kinds and the invoice number on create only (not on rename). They cover has_dependents for counterparties, categories, invoices, tags, accounts and statements. Kinds such as exchange-rates, webhooks, api-keys, entries and payments are neither changed nor tested, and the diff gives no reason they are exempt. |
| nit | Idempotency header schema duplicated and import placed mid-list | `import { z } from 'zod';
...
const idempotencyHeaderSchema = z.string().trim().min(1).max(200);` | The payments route presumably validates the same header. A local copy can drift from it, and the `zod` import sits between local imports. |
| nit | Event published before audit row in counterparty update | `this.deps.events.publish('counterparty.updated', 'counterparty', id, updated);
+      this.deps.audit.record({ actor, action: 'counterparty.updated', ...` | Every other service records the audit row first and then publishes. It is harmless inside one transaction but inconsistent. |

Acceptance points:

- met: F1: every resource kind leaves exactly one audit row and one event per create, update and delete, with the request id (Audit rows and events were added to attachments, categories, notes and tags. Events were added to api-keys, budgets, entries, exchange-rates, statements and webhooks. Audit rows were added to counterparties. test/modules/audit-and-events.test.ts loops over 16 kinds and asserts action names, requestIds, before/after and event payloads, including `{ id }` for deletes. api-keys is not in that list.)
- met: F1: a batch leaves one audit row and one event per row, with the batch request id (`createMany` still calls `this.create` per row, which now audits and publishes. The test `${kind.path}: a batch leaves one audit row and one event per row` asserts `[[`${kind.entity}.created`, 'req-batch']]` for each row of every kind.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` plus the test 'publishes statement.closed when a statement is closed'.)
- met: F1: a settlement that brings an invoice to paid writes one invoice.paid audit row and event, and a short settlement leaves the invoice alone (`this.deps.audit.record({ actor, action: 'invoice.paid', ... before: invoice, after: paidInvoice, requestId });` and `this.deps.events.publish('invoice.paid', ...)`. The test 'records invoice.paid once, only when settlement covers the total' settles 400 and then 600 against a 1000 total.)
- met: F2: paying an invoice without enough settled payments is refused as 409 invalid_transition, and works with enough (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError(...) }`. Tests: 'refuses to pay an issued invoice with no settled payments' and 'refuses when only pending or partial payments exist and accepts enough settled ones'. Whether paidCents counts only settled payments cannot be seen in the diff.)
- met: F3: a taken name or number is duplicate_name with details.name, on create and rename, for every kind with names or numbers (`throw new DuplicateNameError('Category', name)` and the same for Counterparty, Tag and Invoice. Accounts are tested but not changed, so they presumably already did this. The test covers accounts, categories, counterparties and tags on create and rename, and invoices on create only. Other kinds with unique fields, such as exchange-rates, webhooks and api-keys, are not examined.)
- met: F3: a delete that other rows block is has_dependents with counts in details (`throw new HasDependentsError('Category', dependents)` and the same for Counterparty, Tag, Invoice and Statement. New dependents counts were added for accounts (payments, transfers, recurringRules, statements, reconciliations), counterparties (recurringRules) and statements (reconciliations). Tests assert `{ entries: 1, transfers: 1 }`, `{ reconciliations: 1 }` and others.)
- met: F4: transfers honour Idempotency-Key with replay, the idempotency-replayed header, a 422 mismatch and per-route scoping (`createIdempotent` uses `transfersRoute = 'POST /transfers'`, throws `IdempotencyMismatchError(key)` on a hash mismatch and returns `replayed: true`. The route sets `.header('idempotency-replayed', ...)`. Tests: replay writes once, mismatch gives 422 with `{ key: 'k2' }`, a key shared with /payments is free, and no key writes twice.)
- met: Existing replies outside the findings stay as they are; tests that asserted old behaviour are updated (Transfers without a key still return `reply.status(201).send(created)` with no extra header. Changed assertions are invoice-lifecycle (adds invoice.paid) and webhooks (`events: 1` becomes `3` and `2`), and these follow from the new events. The one unrequested behaviour change is the `invoice.status === 'issued'` guard in settle.)

Questions a reviewer would ask:

- Which resource kinds could be missing audit rows or events before this change, and which batch endpoint wrote rows with no trace? The diff only shows the services it fixed, so I cannot confirm that every batch route is covered beyond the tests.
- Can an invoice be settled in any status other than 'issued'? If so, should it still become paid, given the new `invoice.status === 'issued'` guard?
- Why does api-key.revoked publish `{ id }` instead of the row, and why is api-keys left out of the audit and event test?
- Do exchange-rates, webhooks and api-keys have unique names or numbers that should answer duplicate_name? Do entries, payments or attachments have dependents that should answer has_dependents on delete?
- Does `paidCents` count only settled payments? The diff does not show it, and the 'pending or partial' test relies on that.

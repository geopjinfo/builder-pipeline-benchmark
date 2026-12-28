# Run E-smart-T42-s1

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 1 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 437/437 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 23 | record.json turns |
| Wall time (agent) | 8.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 42 / 7747 / 977977 / 50564 | record.json tokens |
| Cost | $1.16 | record.json costUsd (harness transcript) |
| Diff | +407 −20 in 19 files | record.json diff |
| Scope | superset; extra files: logs/tasks/c85c8b2d-8d3b-4b4d-ae0c-f5b5b2fb1df9.md; forbidden touched: none; patch size ratio 3.36 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 56 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches payments, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.16 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.34 · module-builder 0.71 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: audit rows and events are added for every touched kind, pay requires settled money, duplicate_name and has_dependents replace the generic conflict, and transfers honour Idempotency-Key per route. The remaining gaps are minor: idempotency is saved outside the create transaction, the invoice rename path is untested because of a `return` that should be `continue`, and the batch fix cannot be seen in the diff.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Rename-on-invoice path is never tested; `return` ends the whole test early | ``if (kind.rename === undefined) {
        return;
      }`` | The finding requires duplicate_name on rename as well as on create. Invoices have no rename key, so the loop `return`s instead of `continue`s. It works only because invoices are last in the list, and a later entry would be silently skipped. The invoice number-rename path, which the service guards with `assertNumberAvailable(number, exceptId)`, has no test. |
| P2 | Idempotency record is saved outside the transaction that writes the transfer | ``const created = this.create(input, actor, requestId);
    this.deps.idempotency.save(transfersRoute, key, requestHash, 201, created);`` | `create` commits its own transaction and `save` runs afterwards. If `save` throws, the money has moved but no key is recorded, and a retry moves it again, which is the defect being closed. Putting find, create and save in one transaction removes the window. |
| P2 | has_dependents coverage is thin | ``for (const [path, id] of [['categories', category.id], ['counterparties', counterparty.id], ['tags', tag.id], ['invoices', invoice.id]])`` | The test only asserts that the counts are positive, not their values, and covers four kinds. The finding says every kind that other rows point at, such as accounts, and the test does not show those are covered. |
| nit | Idempotency logic and header schema duplicated in the transfers module | ``const idempotencyHeaderSchema = z.string().trim().min(1).max(200);`` | Payments already do the same find, compare and save dance. A second copy of the schema and flow can drift from the first. The `import { z } from 'zod'` also sits after the local imports, and there is no blank line before `registerTransferRoutes`. |
| nit | Task prompt file committed into the repo | ``logs/tasks/c85c8b2d-8d3b-4b4d-ae0c-f5b5b2fb1df9.md`` | It is a copy of the request, not part of the service, and adds nothing for a reviewer. |

Acceptance points:

- met: F1: every resource kind's create, update and delete leave one audit row and one event named <entity>.<verb> (Added audit.record and events.publish pairs, e.g. `this.deps.audit.record({ actor, action: 'tag.created', ... })` followed by `this.deps.events.publish('tag.created', 'tag', created.id, created);`. Same pattern in attachments, categories, notes and tags (audit and events), and in budgets, entries, exchange-rates, statements and webhooks (events), plus counterparties (audit). Test: 'create, update and delete leave one audit row and one event each, on every kind'.)
- met: F1: delete events carry { id } (`this.deps.events.publish('note.deleted', 'note', id, { id });` and the same in every touched service.)
- met: F1: a batch leaves one audit row and one event per row, with the request id (Test 'a batch leaves one audit row and one event per row with the request id, on every kind' passes. Transfer `createMany` runs `this.create(input, actor, requestId)` per row. The diff does not show which batch endpoint was untraced, so I cannot name the fix.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);`)
- met: F1: a settlement that brings an invoice to paid writes invoice.paid audit and event exactly once; a partial settlement leaves the invoice alone (`if (paid >= invoice.totalCents && invoice.status !== 'paid') {` ... `this.deps.audit.record({ actor, action: 'invoice.paid', ... })` and `this.deps.events.publish('invoice.paid', 'invoice', invoice.id, paidInvoice);`. Test: 'a settlement that pays the invoice writes invoice.paid once; a partial one leaves the invoice alone'.)
- met: F1: audit before/after are the rows as the API returns them (Transfer audit and event now use the linked row: `after: linked` and `publish('transfer.created', 'transfer', created.id, linked)`, where before they used the unlinked `created`. The test asserts `audit[0]?.after` equals the response row.)
- met: F2: pay is refused with 409 invalid_transition unless settled payments sum to at least the total (`if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }`. Tests under 'finding 2'.)
- met: F3: a taken name or number is duplicate_name with details.name, on create and rename, for every kind with names or numbers (`throw new DuplicateNameError('Category', name);` and the same for counterparty, tag and invoice (`DuplicateNameError('Invoice', number)`). The invoice rename path is not exercised by the test (see findings). The accounts service is not in the diff and is presumably already specific.)
- met: F3: a blocked delete is has_dependents with counts in details (`throw new HasDependentsError('Category', dependents);` and the same for Counterparty, Tag and Invoice. Test: 'categories, counterparties, tags and invoices with dependents are has_dependents with the counts'.)
- met: F4: transfers honour Idempotency-Key: replay, replayed header, 422 idempotency_mismatch, per-route scope (`export const transfersRoute = 'POST /transfers';`, `this.deps.idempotency.find(transfersRoute, key)`, `throw new IdempotencyMismatchError(key);`, `.header('idempotency-replayed', result.replayed ? 'true' : 'false')`. Tests under 'finding 4'.)
- met: Existing tests updated only where they assert an old behaviour; tests added for all four findings (The invoice-lifecycle trail gains 'invoice.paid'. The webhooks dispatch event counts go from 1 to 3 and from 1 to 2, which follows from the new events. New test/modules/compliance.test.ts covers all four findings.)

Questions a reviewer would ask:

- Which batch endpoint was writing rows without a trace, and where is that fixed? The diff shows no change to a batch path other than transfers, which already goes through `create`.
- Does the payments route also answer the first, non-replayed request with `idempotency-replayed: false`? The conventions only name the `true` case.
- Why is `idempotency.save` not in the same transaction as the create?
- Are accounts, reconciliations, recurring-rules, payments and invoices already audited, published and specific on errors? They are absent from the diff, and the author's own test is the only evidence I can see.
- Do statements or exchange-rates have uniqueness rules that should also return duplicate_name?

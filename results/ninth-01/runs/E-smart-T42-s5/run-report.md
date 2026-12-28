# Run E-smart-T42-s5

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 5 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 438/438 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 21 | record.json turns |
| Wall time (agent) | 16.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 38 / 8468 / 872852 / 48809 | record.json tokens |
| Cost | $1.65 | record.json costUsd (harness transcript) |
| Diff | +534 −23 in 23 files | record.json diff |
| Scope | superset; extra files: logs/tasks/a6230938-6587-4c0d-b47a-4c888873fa78.md, src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 4.39 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 2 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 78 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches payments, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.65 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.31 · module-builder 1.22 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings across the affected modules, with a thorough table-driven compliance test and updated old assertions. The only substantive risks are a possible duplicate invoice.paid on a repeat settlement and a non-atomic transfer idempotency save.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Settlement can emit a second invoice.paid for an invoice that is already paid | ``if (paid >= invoice.totalCents) {
        const paidInvoice = this.deps.repos.invoices.setStatus(invoice.id, 'paid', now);
        if (paidInvoice) {
         ` | The branch has no check that the invoice is not already paid. If a second payment is settled after the total has already been reached (overpayment, or payments created before the first settled), `setStatus` runs again. That overwrites `paidAt` and writes a second `invoice.paid` audit row and event. The task says `invoice.paid` appears exactly once. Whether payment creation prevents this is not visible in the diff, and no test covers it. |
| P2 | Transfer write and idempotency record are not atomic | ``const created = this.create(input, actor, requestId);
    this.deps.idempotency.save(transfersRoute, key, requestHash, 201, created);`` | `create` commits its own transaction and `save` runs afterwards. If `save` throws, the money has moved but the key is not recorded, so a retry moves it again. Wrapping both in one transaction would close that gap. It may match how payments already work, but it is a weakness for a money-moving path. |
| P2 | Pay refusal reports a misleading transition | ``throw new InvalidTransitionError('Invoice', existing.status, to);`` | For an issued invoice that lacks payments, the error reads as if issued to paid were not allowed. The code is correct, but the message gives the caller no hint that the cause is insufficient settled payments. |
| nit | Task prompt copied into the repo | `diff --git a/logs/tasks/a6230938-6587-4c0d-b47a-4c888873fa78.md ... +Use the build-module-pipeline skill installed in this repository for this task.` | A log file unrelated to the service is part of the change. |
| nit | Dead branches and a DB shortcut in the tests | ``kind.collection === '/invoices' ? `INV-O${nextSeq()}` : `other-${nextSeq()}`` after `if (kind.collection === '/invoices') continue;`; `ctx.db.prepare("UPDATE i` | The invoice ternary can never take its first branch. The success path of /pay is reached only by rewriting the database, because settlement now marks the invoice paid on its own. That is acceptable but fragile. |
| nit | A repeated Idempotency-Key header silently disables idempotency | ``if (typeof header === 'string') {`` | If the header arrives as an array, the request falls through to a plain `create` with no idempotency and no error. |

Acceptance points:

- met: Every resource kind: create, update and delete each leave exactly one audit row (<entity>.created/.updated/.deleted, with before/after) and exactly one event of the same name (Audit and publish pairs were added in attachments, budgets, categories, counterparties, entries, exchange-rates, notes, statements, tags, webhooks and api-keys, e.g. `this.deps.events.publish('budget.created', 'budget', created.id, created);` and `this.deps.events.publish('tag.deleted', 'tag', id, { id });`. The test 'audits and publishes one event for every create, update and delete of every resource kind' loops over every path in /openapi.json. Hidden tests 19/19 passed. I cannot see accounts, payments, reconciliations, recurring-rules or the other transfer verbs in the diff, so I am relying on the test for those.)
- met: Audit `after` and event payload equal the row as the API returns it (Transfers: audit and event moved after `link` and now use `after: linked` and `publish('transfer.created', ..., linked)`. The original recorded the unlinked row. The test compares `JSON.stringify(seen.audit[0]?.after) === JSON.stringify(expectedRow)`.)
- met: A batch leaves one audit row and one event per row, with the request id (`createMany` calls `this.create(input, actor, requestId)` for each row. The test 'audits and publishes one event per row of every batch endpoint, with the request id' checks `requestId === 'req-batch'` for each row.)
- met: Closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and the test 'publishes statement.closed when a statement is closed'.)
- met: A settlement that brings an invoice to paid audits and publishes invoice.paid exactly once; a short settlement leaves the invoice alone (`this.deps.audit.record({ actor, action: 'invoice.paid', ... before: invoice, after: paidInvoice, requestId });` plus the matching publish. The test 'audits and publishes invoice.paid once when a settlement pays the invoice' covers both the short and the full case. See the finding on a repeat settlement.)
- met: Marking an invoice paid is refused as invalid_transition (409) unless settled payments cover the total (`if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }`. The tests 'refuses to mark an issued invoice with no settled payments as paid' and 'refuses while the settled payments fall short, counting only settled ones' cover it.)
- met: Taken name or number is duplicate_name (409) with details.name, on create and rename, for every kind with names or numbers (`throw new DuplicateNameError('Category', name);`, and the same for Counterparty, Tag and Invoice. The test 'answers duplicate_name on create and on rename...' checks `details.name`. Accounts already used the specific code.)
- met: A blocked delete is has_dependents (409) with counts in details, for every kind other rows point at (`throw new HasDependentsError('Category', dependents);` for category, counterparty, tag and invoice. The diff adds a new `StatementRepository.dependents` and extends the account and counterparty dependents. The test 'answers has_dependents with the counts when a delete is blocked' and the test on every kind of row that points at an account or a counterparty cover these.)
- met: Transfers honour Idempotency-Key: replay with `idempotency-replayed: true`, idempotency_mismatch (422) for another body, keys scoped per route (`export const transfersRoute = 'POST /transfers';`, `find(transfersRoute, key)`, `throw new IdempotencyMismatchError(key)`, and the route sets `.header('idempotency-replayed', result.replayed ? 'true' : 'false')`. The tests 'replays the first reply for the same key and body and writes once' and 'answers the same key with another body as idempotency_mismatch' cover it, including the cross-route key.)
- met: Existing tests stay green, and tests that asserted the old behaviour are updated (Regressions: 0. The diff updates `assert.deepEqual(trail, ['invoice.created', 'invoice.issued', 'invoice.paid']);` and the webhook dispatch counts (`events: 3`, `events: 2`), which follow the new events.)
- met: Tests added for the four findings (New file test/modules/compliance.test.ts has sections for audit and events, pay refusal, error codes and transfer idempotency.)

Questions a reviewer would ask:

- Can a payment be created or settled on an invoice that is already paid, or for an amount beyond the remaining balance? If so, what stops a second `invoice.paid` row and event?
- Does the payments route save its idempotency record inside the same transaction as the write? Should transfers match it?
- The api-key audit actions changed from `api-key.issued` and `api-key.revoked` to `.created` and `.deleted`. Does anything outside the repo read the old action names?
- Which batch endpoint was writing rows without a trace? Its fix is not visible in the diff, so was it already covered by `create`?
- `statements.delete` now returns has_dependents when reconciliations exist. What happened to that request before: a foreign-key 500, or a successful delete?

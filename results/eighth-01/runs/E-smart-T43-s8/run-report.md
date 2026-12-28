# Run E-smart-T43-s8

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 8 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 440/440 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 19 | record.json turns |
| Wall time (agent) | 8.8 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 34 / 6926 / 684713 / 46024 | record.json tokens |
| Cost | $0.97 | record.json costUsd (harness transcript) |
| Diff | +408 −41 in 25 files | record.json diff |
| Scope | superset; extra files: logs/tasks/84d0884a-8642-4ad9-8236-c888da02793a.md, src/modules/reconciliations/repository.ts; forbidden touched: none; patch size ratio 2.28 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 46 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.97 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.26 · module-builder 0.56 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/ledger-audit.md | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 0 | record.json agentCommits |

## Hidden tests by name

- pass refuses to complete a reconciliation whose difference is not zero
- pass shows the ledger as it is now while the reconciliation is not completed
- pass freezes a completed reconciliation: the ledger may move on, the row does not
- pass [keeps] an open reconciliation can still be edited, refreshed and deleted
- pass refuses pending payments that together exceed the total, and says how much is left
- pass reports pending money on the balance and keeps outstanding as what nobody has promised yet
- pass frees the amount when a pending payment fails or is deleted
- pass refuses to delete a settled payment, whose entry is on the books
- pass [keeps] a payment that fits is accepted and settles as before
- pass deleting a transfer takes its two entries off the books
- pass deleting a transfer whose source would go negative without it is still a delete of both entries
- pass refuses to delete an account that other rows point at, with one count per kind
- pass refuses to delete an account referenced by rows that are not entries, without a server error
- pass [keeps] an account nothing points at is deleted, and one with entries is refused with the count
- pass refuses an attachment or a note whose target does not exist, naming the field
- pass [keeps] accepts an attachment or a note for every target kind that exists
- pass a batch with one dangling target writes nothing

## Regressions

none

## Judge (blind)

Summary: The change closes all four findings: the reconciliation live view and freeze, the pending-aware payment cap and balance shape, the transfer and account delete fixes, and the target-existence checks. It is backed by targeted tests and README updates, and 17/17 hidden tests, the existing suite and the typecheck pass. The main unconfirmed risks are a possible payment-amount update bypass, a hard-coded entity-type map, and the per-row cost of the live reconciliation query.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Payment amount edits may bypass the new cap | **unanchored** | Only `create` in the payment service was changed to count pending payments. If a pending payment's `amountCents` can be changed through PATCH, a client can create within the cap and then raise the amount above the invoice total. The diff does not show the update path, so this cannot be confirmed either way. |
| P2 | The target-existence map is hard-coded and duplicated in two services | ``const tables: Record<string, { exists(id: string): boolean }> = { account: repos.accounts, entry: repos.entries, invoice: repos.invoices, payment: repos.paymen` | The same map is copied into the attachments and notes services. If either schema accepts an entity type outside these five, `tables[entityType]?.exists(...)` is undefined and every valid target would be rejected as dangling. Keeping the list in sync with the schema enums is manual. |
| P2 | The live reconciliation view recomputes the SUM three times per row, for every read and in COUNT | ``CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE ${liveActual} END AS actual_cents, ... ELSE r.expected_cents - ${liveActual} END AS difference_cents,` | The correlated subquery is repeated per row, and the list's COUNT(*) runs it over the whole table. This is correct but costly on large ledgers. A join or a single derived column would compute it once. |
| nit | String-sniffed parameter count in the dependents query | ``const params = where.includes(' OR ') ? [id, id] : [id];`` | The parameter list is derived by inspecting the SQL text instead of being declared with each entry. A fifth parameter or a changed condition would break this silently. |
| nit | Task prompt copy committed under logs/ | ``+++ b/logs/tasks/84d0884a-8642-4ad9-8236-c888da02793a.md`` | This is a process artifact, not part of the service change, and it adds noise to the diff. |
| nit | README DELETE row is overloaded | ``\| Delete (409 `has_dependents` when referenced; for accounts the details count ... a settled payment cannot be deleted) \|`` | The generic resource table now carries account, transfer and payment specifics in one cell. A separate note would read better. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; a non-zero difference is refused as an invalid transition (409) with from/to details (`const allowed = {"completed":["matched"]}`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, `invalid_transition` and details `{ from: 'open', to: 'completed' }`)
- met: F1: while not completed, every read (single and list) shows the live ledger balance, difference and status for all entries dated on or before as_of, however the entry changed (`const liveActual = '(SELECT COALESCE(SUM(e.amount_cents), 0) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of)'`, used in `findById`, `findByIds` and `list` through `liveTable`. The test covers create, patch amount, move date, move account, delete and transfer, plus a list read and a `status=matched` filter.)
- met: F1: a completed reconciliation is frozen; update, delete and refresh are refused as invalid transitions; a non-completed one can still be updated, refreshed and deleted (`this.assertNotCompleted(existing, 'updated')` and `(existing, 'deleted')`; `CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE ...`; `setStatus` now persists `actual_cents` and `difference_cents`. The refresh guard is not in the diff, but the test asserts 409 for refresh on a completed reconciliation. The test 'still updates, refreshes and deletes...' covers the non-completed case.)
- met: F2: settled plus pending never exceed the invoice total; refusal uses the catalogue code with remainingCents and the amount asked (`const outstanding = invoice.totalCents - paidCents(...) - this.deps.repos.payments.sumForInvoice(invoice.id, 'pending')`; test asserts 422, `amount_exceeds_balance` and details `{ remainingCents: 2000, amountCents: 2500 }`)
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents (total less both) alongside existing fields (`pendingCents` added to `InvoiceBalance`; `outstandingCents: invoice.totalCents - paidCents - pendingCents`; invoices.test balance deepEqual updated)
- met: F2: failed or deleted payment frees its amount; a settled payment cannot be deleted (invalid transition from settled) (Only `'pending'` is summed. `if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`. Test 'reports paid, pending and outstanding and frees a failed or deleted amount' and test 'refuses to delete a settled payment'.)
- met: F3: deleting a transfer removes its two entries in the same transaction, balances and counts return, delete still audited (`this.deps.repos.entries.delete(entryId)` inside the existing `transaction(...)` before `audit.record`; test checks balances `[5000, 1, 0, 0]`, entries return 404, and the `transfer.deleted` audit row)
- met: F3: deleting an account with dependents is refused with has_dependents and per-kind counts under the named keys, omitting zeros, with transfers counted from either side; a free account is still deleted (`referencing` list with `'from_account_id = ? OR to_account_id = ?'`; test asserts `{ entries: 3, statements: 1, payments: 1, transfers: 2, recurringRules: 1, reconciliations: 1 }`, a destination-only case `{ transfers: 1 }`, and 204 for a free account)
- met: F4: attachment or note with a nonexistent target gives 400 naming entityId, for every entity type accepted; existing targets accepted; a batch with one dangling target writes nothing (`throw new ValidationError('Invalid note', [{ path: 'entityId', ... }])` in both services; test iterates entry/invoice/payment/counterparty for attachments and account/entry/invoice/counterparty for notes; the batch tests assert 400 and unchanged totals. Whether the five-type map covers every type the schemas accept is not visible in the diff.)
- met: Existing tests updated only where they asserted the old behaviour; documentation kept in step; tests added for all four findings (New test/modules/ledger-audit.test.ts covers all four findings; README rows and a paragraph updated; edited tests are the ones that relied on dangling ids, over-total pending payments, completing a non-matched reconciliation, or the old balance shape)

Questions a reviewer would ask:

- Is `amountCents` patchable on a pending payment, and if so does update re-check the invoice cap?
- Where is the refresh guard for completed reconciliations implemented, given that service.refresh is not in the diff? Is it covered in the same transaction as the status check?
- Do the attachment and note schemas accept any entity type beyond account/entry/invoice/payment/counterparty?
- Should deleting a transfer's entries also emit entry.deleted events or audit rows, or is the single transfer.deleted record intended to cover them?
- Is the completion write (`setStatus` persisting the live actual and difference) atomic with the status check, so the frozen numbers are the ones that justified the match?

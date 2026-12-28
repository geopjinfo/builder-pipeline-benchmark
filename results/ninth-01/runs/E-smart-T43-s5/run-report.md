# Run E-smart-T43-s5

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 5 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 442/442 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 21 | record.json turns |
| Wall time (agent) | 12.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 38 / 6816 / 879789 / 50794 | record.json tokens |
| Cost | $0.94 | record.json costUsd (harness transcript) |
| Diff | +401 −43 in 25 files | record.json diff |
| Scope | superset; extra files: logs/tasks/1fd190c1-0447-4e22-a790-c7d7f10354cd.md, src/modules/reconciliations/repository.ts; forbidden touched: none; patch size ratio 2.25 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 45 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.94 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.32 · module-builder 0.48 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/ledger-audit.md | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close four ledger audit findings: reconciliation sign-off, pending payment cap, delete cascades, attachment and note targets | record.json agentCommits |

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

Summary: The change closes all four findings: reconciliations are derived live from the entries and frozen on completion, pending payments count against the invoice total, transfer and account deletes are consistent, and attachment and note targets are checked. The remaining concerns are minor: an unsafe cast in the dispatch, entry deletes that skip events on transfer delete, and a possible uncapped payment update path.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Unsafe cast in the entity-type dispatch hides unsupported types | `}[entityType as 'account' \| 'entry' \| 'invoice' \| 'payment' \| 'counterparty']();` | The cast silences the compiler. If the schema enum for attachments or notes accepts any other type, the lookup returns undefined and calling it throws a TypeError, so the request ends in a 500. That is the same class of failure the audit was closing. A typed Record keyed on the enum would make the compiler check coverage. |
| P2 | Transfer delete removes entries through the repository, so no entry events or audit rows are written | `this.deps.repos.entries.delete(entryId);` | A normal entry delete probably audits and publishes an entry.deleted event. Here consumers of the outbox and audit log never learn that the entries disappeared. The task only requires the transfer delete to be audited as today, so this is acceptable but worth confirming. |
| P2 | Live balance subquery is evaluated several times per row | `r.expected_cents - (${liveActual}) AS difference_cents,
  CASE WHEN r.status = 'completed' THEN 'completed' WHEN r.expected_cents - (${liveActual}) = 0 THEN 'ma` | The correlated SUM is repeated inside the view. List and count run it over every reconciliation before the WHERE and LIMIT can cut rows. This is fine at small scale, but it needs an entries(account_id, occurred_at) index to stay cheap. |
| nit | Duplicated existence check, and a task log committed | `private assertEntityExists(entityType: CreateNoteInput['entityType'], entityId: string): void {` | The same dispatch is copied into the attachments service. It could live in one shared helper. The added logs/tasks/*.md file is just the task prompt and does not belong in the change. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a non-zero difference is a 409 invalid_transition with from/to in the details (`const allowed = {"completed":["matched"]}`; the transition reads `existing` through the live view, so status is derived from the current difference. Test 'refuses to complete a reconciliation whose difference is not zero' asserts details {from:'open',to:'completed'}.)
- met: F1: while not completed, every read (single or list) follows the current entries on or before the date, including created, changed, moved, deleted and transfer-written entries (`liveActual` = `CASE WHEN status = 'completed' THEN actual_cents ELSE COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0) END`, used by findById, the batch lookup and list through `liveSource`. Tests: 'follows entries created, changed, moved and deleted while not completed' and 'sees entries written by a transfer'.)
- met: F1: a completed reconciliation is frozen; update, delete and refresh are refused as invalid_transition (setStatus now persists `actual_cents = ?, difference_cents = ?` at completion; update and delete throw `InvalidTransitionError('Reconciliation', existing.status, 'updated'|'deleted')`. Test 'freezes a completed reconciliation' asserts 409 for PATCH, DELETE and refresh. The refresh guard is not in the diff, so I can't tell where it comes from.)
- met: F1: a non-completed reconciliation can still be updated, refreshed and deleted (Test 'still updates, refreshes and deletes a reconciliation that is not completed'.)
- met: F2: settled plus pending payments never exceed the invoice total; the refusal carries remainingCents and the amount asked for (`const outstanding = invoice.totalCents - paidCents(...) - this.deps.repos.payments.sumForInvoice(invoice.id, 'pending')` feeds `AmountExceedsBalanceError(outstanding, input.amountCents)`. Test asserts details {remainingCents:2000, amountCents:2500}.)
- met: F2: the invoice balance reports paidCents, pendingCents and outstandingCents (total less both) (`outstandingCents: invoice.totalCents - paidCents - pendingCents`, plus `pendingCents` in the InvoiceBalance interface. Tests in invoices.test.ts and ledger-audit.test.ts.)
- met: F2: a failed or deleted payment frees its amount; a settled payment cannot be deleted (invalid transition from settled) (Pending is summed by status, so fail and delete free the amount. `if (existing.status === 'settled') throw new InvalidTransitionError('Payment', existing.status, 'deleted')`. Tests 'frees the amount…' and 'refuses to delete a settled payment'.)
- met: F3: deleting a transfer removes its two entries in the same transaction; balances and counts return to their prior values; the delete is still audited (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId) }` inside the `transaction(...)` that records `transfer.deleted`. Test 'removes both entries of a deleted transfer'.)
- met: F3: deleting a referenced account is refused with has_dependents and per-kind counts under the specified keys; transfers count on either side; non-zero keys only; a free account is still deleted (`['transfers', 'transfers', 'from_account_id = ? OR to_account_id = ?']` and `if (Number(row?.count ?? 0) > 0) counts[key] = ...`. Tests assert {entries:3, statements:1, payments:1, transfers:2, recurringRules:1, reconciliations:1}, {statements:1}, and 204 for a free account.)
- met: F4: an attachment or note whose target is missing in its entity-type table is a 400 naming entityId; an existing target is accepted; a batch with one dangling target writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', message: ... }])` in both services. Tests cover the missing target, a wrong-table id, and a batch with total 0 after the failure. Not every entity type is tested for both resources (attachments skip account, notes skip payment).)
- met: Existing tests updated only where they asserted the old behaviour; docs kept in step; tests added (Edits to the helpers, the CLI and client tests, the invoice-lifecycle balance (`['issued', 6000, 0]`) and the payment amounts all follow the new rules. The README rows are updated. test/audit/ledger-audit.test.ts is new.)

Questions a reviewer would ask:

- Does PATCH /payments/:id allow changing amountCents or invoiceId on a pending payment? If so, that path can push settled plus pending over the total without going through the new check.
- Where does the 409 on refresh of a completed reconciliation come from? The diff shows no change in the refresh path, so is it an existing guard?
- Does the entry delete used for transfers need to emit entry.deleted or an audit row, as a direct entry delete does?
- Which entity types do the attachment and note schemas accept? Does the dispatch table cover all of them?
- Is there an index on entries(account_id, occurred_at) to support the live reconciliation query?

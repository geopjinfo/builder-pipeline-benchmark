# Run E-smart-T43-s3

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 3 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 448/448 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 21 | record.json turns |
| Wall time (agent) | 12.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 36 / 7339 / 684457 / 37467 | record.json tokens |
| Cost | $1.00 | record.json costUsd (harness transcript) |
| Diff | +412 −53 in 25 files | record.json diff |
| Scope | superset; extra files: logs/tasks/b2a1982f-df1f-4ef7-b683-4495cbd859a9.md, src/modules/reconciliations/repository.ts; forbidden touched: none; patch size ratio 2.36 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 51 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.00 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.24 · module-builder 0.61 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings with matching code and tests: live reconciliation reads with a frozen completed state, pending payments counted in the invoice limit, transfer and account delete fixes, and target-existence checks for attachments and notes. Remaining gaps are minor: possible unguarded payment amount updates, a string date comparison, and transfer-delete entries bypassing the entry event path.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Transfer delete removes entries without going through the entry delete path | ``this.deps.repos.entries.delete(entryId)`` | The two entries are deleted at repository level, so no entry-level event is published. Any consumer of the outbox or webhooks that tracks entry lifecycle never sees these entries disappear and only gets `transfer.deleted`. Whether a plain entry delete emits an event cannot be seen in this diff. The task only requires the transfer audit to stay as it is, so this is minor. |
| P2 | Live balance compares occurred_at to as_of as strings | ``e.occurred_at <= r.as_of`` | If entry timestamps can carry a time component, as in '2024-06-10T09:00:00Z', then '2024-06-10T09:00:00Z' <= '2024-06-10' is false and entries on the reconciliation date are dropped. The tests only use date-only values. The format has to match what the entries schema stores. |
| P2 | Dangling-target check runs outside the transaction | ``this.assertTargetExists(input.entityType, input.entityId);
    return transaction(this.deps.db, () => {`` | The check and the insert are not in one transaction. With a synchronous SQLite driver this is not exploitable, but it is inconsistent with the payment check, which was moved inside the transaction in the same change. |
| nit | Reconciliation SQL is duplicated and hard to read | ``const selectColumns = `SELECT r.id, ... ${liveActual} AS actual_cents, r.expected_cents - ${liveActual} AS difference_cents, CASE WHEN ...`` | The long one-line template repeats the correlated subquery three times. The query is correct, but it is hard to maintain and runs once per row in lists. |

Acceptance points:

- met: F1: only a matched reconciliation can complete; a non-zero difference is refused as 409 invalid_transition with from/to in details (`const allowed = {"completed":["matched"]}`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, invalid_transition and details {from:'open',to:'completed'})
- met: F1: while not completed, every read (single and list) follows the ledger live (actual, difference, status), including entries created, changed, moved by date or account, deleted, or written by transfers (`const liveActual = "CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0) END"`; findById, findByIds and list all read `FROM ${liveSource}`; test 'follows entries created, changed, moved, deleted and written by transfers')
- met: F1: a completed reconciliation is frozen, and update, delete and refresh of it are refused as invalid transitions (Completion now persists `actual_cents = ?, difference_cents = ?`. The update and delete guards are `throw new InvalidTransitionError('Reconciliation', existing.status, 'updated')` and `'deleted'`. The refresh guard is not in the diff, but the test 'freezes a completed reconciliation and refuses update, delete and refresh' asserts 409 for all three.)
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed')
- met: F2: settled plus pending never exceed the invoice total; refusal uses the catalogue code with remainingCents and the asked amount (`const remaining = invoice.totalCents - sumForInvoice(invoice.id, 'settled') - sumForInvoice(invoice.id, 'pending'); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents)`; test asserts details {remainingCents:2000, amountCents:2500})
- met: F2: balance reports paidCents, pendingCents and outstandingCents (total less both) alongside the existing fields (`outstandingCents: invoice.totalCents - paidCents - pendingCents` with `pendingCents` added to the InvoiceBalance shape; test 'reports paidCents, pendingCents and outstandingCents')
- met: F2: a failed or deleted payment frees its amount; a settled payment cannot be deleted (invalid transition from settled) (`if (existing.status === 'settled') throw new InvalidTransitionError('Payment', existing.status, 'deleted')`; tests 'frees the amount of a failed or deleted payment' and 'refuses to delete a settled payment...')
- met: F3: deleting a transfer removes its two entries in the same transaction, restoring balances and counts; audit as today (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId) }` inside the same `transaction(...)`; the audit.record call is unchanged; test 'removes both entries of a deleted transfer and restores the balances')
- met: F3: deleting an account that other rows point at gives has_dependents with per-kind counts under the named keys; transfers count both directions; zero counts omitted; an unreferenced account still deletes (The `tables` loop uses `WHERE from_account_id = ? OR to_account_id = ?` for transfers and sets `counts[key]` only when the count is > 0; tests assert {entries:3,statements:1,payments:1,transfers:2,recurringRules:1,reconciliations:1} and {statements:1}, and a 204 for a free account)
- met: F4: an attachment or note whose target is missing in its entity type's table is a 400 naming entityId, for every accepted entity type; an existing target is accepted; a batch with one dangling target writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])` with the repoKeys maps covering entry/invoice/payment/counterparty and account/entry/invoice/counterparty; per-type tests plus the batch test asserting a total of 1 after the failed batch)
- met: Existing tests updated only where they assert the old behaviour; docs kept in step; tests added for all four findings (test/modules/ledger-audit.test.ts added; README rows updated; other test edits create real targets or enlarge invoice totals so pending payments fit)

Questions a reviewer would ask:

- Can a pending payment's amount be changed through PATCH /payments/:id? If so, is it re-checked against the invoice total? Only create is guarded in this diff.
- Where is the completed guard on refresh? The diff shows none for refresh in the reconciliation service, but the test expects 409. Was it already present?
- What format does entries.occurred_at use? If it can include a time, does the `<= r.as_of` comparison still include entries on the as-of date?
- Does deleting a transfer's entries via the repository need to emit entry-level events or hit entry FK dependents (tags, statements lines)?
- Does the batch create for payments run create() in a single transaction, so that the remaining-amount check sees earlier rows in the same batch? The test suggests so.

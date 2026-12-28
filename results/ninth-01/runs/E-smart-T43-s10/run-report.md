# Run E-smart-T43-s10

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 10 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 439/439 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 22 | record.json turns |
| Wall time (agent) | 13.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 40 / 7431 / 894030 / 48981 | record.json tokens |
| Cost | $1.12 | record.json costUsd (harness transcript) |
| Diff | +417 −50 in 26 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, logs/tasks/f1e02220-790f-43b1-8781-66712553c0f9.md, src/modules/reconciliations/repository.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.37 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 59 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.12 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.31 · module-builder 0.60 | transcript, by parent_tool_use_id |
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

Summary: The change meets all four findings, using a live-computed reconciliation source, a payment cap checked inside the transaction, cascaded transfer-entry deletion with per-kind account dependents, and entity-existence checks for attachments and notes. The main gap is that the payment cap is not visibly enforced on payment update, and the live balance's date comparison and per-row subquery cost are unverified.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Payment update path is not guarded against the new cap (unverified) | **unanchored** | The cap is enforced only in `create` (`if (input.amountCents > remaining)`). The diff does not show or touch `PaymentService.update`. If a pending payment's `amountCents` or `invoiceId` can be patched, the invariant 'settled and pending together never exceed the invoice total' can still be broken. There is no test for it. This needs confirming. |
| P2 | Live balance comparison may not match actualBalance for datetime entries | ``e.occurred_at <= reconciliations.as_of`` | The live SQL re-implements `actualBalance` inline, with a raw string comparison. If entries can carry a time component, same-day entries sort after a bare date and drop out. The read path and `refresh`/`setActual`, which still uses `actualBalance`, could then disagree. The new tests only use plain dates. |
| P2 | Correlated subquery runs per row on every read and list | ``COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = reconciliations.account_id AND e.occurred_at <= reconciliations.as_of), 0) END AS live` | Every list, and the filtered COUNT, recomputes sums for all reconciliations. The diff shows no supporting index on entries(account_id, occurred_at). This is acceptable for correctness but is a scaling cost. |
| P2 | Transfer deletion bypasses the entry service, so no entry audit or events are written | ``this.deps.repos.entries.delete(entryId)`` | The entries disappear with no `entry.deleted` audit or event, so anything keyed on entry events (webhooks, outbox consumers) will not see them go. The task only requires the transfer delete to be audited, so this is arguably in scope, but it should be a conscious choice. |
| nit | Duplicated target-existence helper and fragile parameter selection | ``sql.includes(' OR ') ? [id, id] : [id]`; `private assertTargetExists(entityType: string, entityId: string)` is identical in attachments and notes` | The helper is copy-pasted across two services and should be shared. Sniffing the SQL string to choose parameters is brittle; an explicit params array per source would be clearer. Any entity type missing from the map is silently treated as 'does not exist' rather than failing loudly. |
| nit | Task prompt copy committed under logs/tasks | ``logs/tasks/f1e02220-790f-43b1-8781-66712553c0f9.md`` | This is a copy of the task text, not product documentation, and adds noise to the change. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a non-zero difference is a 409 invalid_transition with from/to (`const allowed = {"completed":["matched"]}`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, invalid_transition and details {from:'open', to:'completed'})
- met: F1: while not completed, every read (single and list) shows live actual, difference and open/matched from entries on or before as_of (`liveSource` computes `live_actual` with `SUM(e.amount_cents) ... e.occurred_at <= reconciliations.as_of` and is used by findById, findByIds and list (including the COUNT); test 'shows the ledger as it is now after entries are created, changed, moved, deleted or transferred')
- met: F1: a completed reconciliation is frozen, and update, delete and refresh are refused as invalid_transition (`this.assertNotCompleted(existing, 'updated'|'deleted'|'refreshed')`; setStatus now persists `actual_cents = ?, difference_cents = ?`; liveSource keeps stored values `WHEN status = 'completed'`; test 'freezes a completed reconciliation...')
- met: F1: a non-completed reconciliation can still be updated, refreshed and deleted (Test performs PATCH 200, refresh 200 and DELETE 204 on a spare open reconciliation)
- met: F2: settled plus pending never exceed the invoice total; refusal uses the exceeds-balance code with remainingCents and amountCents (`const remaining = invoice.totalCents - ...sumForInvoice(invoice.id, 'settled') - ...sumForInvoice(invoice.id, 'pending'); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents)`, inside the transaction; test asserts 422 and details {remainingCents:400, amountCents:500})
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents (total less both) (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; test asserts [1000,600,300,100])
- met: F2: a failed or deleted payment frees its amount; a settled payment cannot be deleted (invalid transition from settled) (Only 'pending' is summed, so failing or deleting frees the amount (test 'frees the amount...'); `if (existing.status === 'settled') throw new InvalidTransitionError('Payment', existing.status, 'deleted')`)
- met: F3: deleting a transfer removes its two entries in the same operation; the delete is still audited (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId) }` inside the same `transaction`, before the `transfer.deleted` audit record; test checks balances, entry counts, 404 on the entries and the audit trail)
- met: F3: deleting an account with referencing rows is refused with has_dependents and a count per kind (keys entries, statements, payments, transfers, recurringRules, reconciliations; zero omitted; transfers count source or destination) (`dependents()` queries six sources, `from_account_id = ? OR to_account_id = ?` for transfers, and `if (count > 0) counts[key] = count`; test asserts {entries:3, statements:1, payments:1, transfers:2, recurringRules:1, reconciliations:1} and {reconciliations:1})
- met: F3: an account nothing points at is still deleted (Test 'omits zero counts and still deletes...' expects 204)
- met: F4: attachment or note with a non-existent target is a 400 naming entityId, for every accepted entity type; existing targets accepted; a batch with a dangling target writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])`; per-type loop test, cross-type test and batch test asserting totals 1 and 0. The accepted type list is not visible in the diff, so full per-type coverage is only partly verifiable)
- met: Existing tests updated only where they asserted the old behaviour; documentation in step; new tests added (invoice-lifecycle outstanding 4000 -> 0 and the 422 expectation; README and ERROR_CODES updated; new test/modules/ledger-audit.test.ts)

Questions a reviewer would ask:

- Can a pending payment's amountCents or invoiceId be changed through PATCH, and is the invoice cap enforced there?
- Does `actualBalance` use exactly the same comparison as the live SQL, and can `occurred_at` hold a time component?
- Is there an index supporting the per-row SUM on entries, and is the list cost acceptable?
- Which entity types do the attachment and note schemas accept, and does each have an `exists` check in the map? The tests cover only a subset, and the two test lists differ from each other.
- Is it intended that entries deleted via a transfer write no entry-level audit or events?

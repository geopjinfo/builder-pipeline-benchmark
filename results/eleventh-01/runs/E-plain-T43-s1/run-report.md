# Run E-plain-T43-s1

Arm E-plain (builder-pipeline-plain) · task T43 (integrity-audit) · seed 1 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 444/444 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 34 | record.json turns |
| Wall time (agent) | 8.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 66 / 24684 / 2864003 / 116023 | record.json tokens |
| Cost | $1.00 | record.json costUsd (harness transcript) |
| Diff | +461 −53 in 26 files | record.json diff |
| Scope | superset; extra files: src/modules/invoices/repository.ts, src/modules/payments/openapi.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts; forbidden touched: none; patch size ratio 2.61 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 33 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.00 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.87 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with a live-computed reconciliation view, pending-aware payment limits, cascading transfer deletes with per-kind account dependents, and entity-existence validation, and the new and updated tests assert the expected behaviours. Remaining gaps are minor: OpenAPI is incomplete for the invoice balance, account delete and attachment/note create, the live view could be slow, and a possible pending-payment amount update path was not visible in the diff.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | OpenAPI is not fully updated for the new behaviour | **unanchored** | The diff adds 409 responses to the payments and reconciliations openapi files and rewrites the README. It does not touch the invoice balance response schema, which should now include `pendingCents`. It also leaves the account delete 409 details and the entityId 400 for attachments and notes undocumented. The task says to keep documentation in step. If the TS client has an InvoiceBalance type, it may be stale as well. |
| P2 | Live reconciliation view recomputes the balance twice per row and for every row, on every read | ``ELSE COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0) END` interpolated as `${liveActual` | The correlated subquery is written twice per row. Filters, `COUNT(*)` and `WHERE id = ?` are applied outside the wrapped subselect, so SQLite may evaluate every reconciliation, not just the requested ones. This is correct but may be slow on large tables. Computing it once in an inner select, or pushing the id filter down, would be safer. |
| P2 | Dependents query builds its parameters by splitting the SQL fragment | ``where.split('?').slice(0, -1).map(() => id)`` | Deriving the parameter list from the placeholder count is fragile and hard to read. Adding a fourth placeholder, or a literal '?' in a clause, would silently break it. An explicit params array per table entry is clearer. |
| nit | Existence checks run outside the transaction | ``this.assertEntityExists(input.entityType, input.entityId);
    return transaction(this.deps.db, () => {`` | Harmless with a synchronous single-connection database, but the check and the write are not in one transaction. Putting the check inside would make the intent obvious. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a non-zero difference is a 409 invalid transition with from/to (`const allowed = {"completed":["matched"]}`; test 'refuses to complete while the difference is not zero' asserts 409, invalid_transition and details {from:'open', to:'completed'})
- met: F1: until completed, every read (single or list) shows the ledger as it is now, following create, change, move (date or account), delete and transfer-written entries (`liveActual = CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0) END`, used by findById, findByIds and list through `liveSource`; test 'follows entries created, changed, moved, deleted and written by a transfer')
- met: F1: a completed reconciliation is frozen, and update, delete and refresh of it are refused as invalid transitions (`assertNotCompleted(this.get(id), 'updated'|'deleted'|'refreshed')`; `setStatus` now persists `actual_cents = ?, difference_cents = ?` at completion; test 'freezes a completed reconciliation and refuses update, delete and refresh')
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed')
- met: F2: settled and pending together never exceed the invoice total; a refusal uses the amount-exceeds code with remainingCents and the amount asked for (`const outstanding = invoice.totalCents - paidCents(invoice.id) - pendingCents(invoice.id)`; test asserts 422, 'amount_exceeds_balance' and details {remainingCents: 2000, amountCents: 2500})
- met: F2: the invoice balance reports paidCents, pendingCents and outstandingCents (total less both) (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; invoices.test.ts expects `pendingCents: 0`)
- met: F2: a failed or deleted payment frees its amount; a settled payment cannot be deleted (409 invalid transition from settled) (`if (existing.status === 'settled') throw new InvalidTransitionError('Payment', existing.status, 'deleted')`; tests 'reports settled, pending and outstanding, and frees a failed or deleted payment' and 'refuses to delete a settled payment')
- met: F3: deleting a transfer removes its two entries in the same operation, and the delete is still audited (inside `transaction(...)`: `this.deps.repos.entries.delete(entryId)` for debitEntryId and creditEntryId; test compares balances and entry counts before and after, expects 404 on the entries, and expects audit ['transfer.created','transfer.deleted'])
- met: F3: deleting a referenced account is refused with has_dependents and per-kind counts under the named keys (transfers counted as source or destination, zero counts omitted); an unreferenced account is still deleted (`dependentTables` with `'from_account_id = ? OR to_account_id = ?'` and `if (count > 0) counts[key] = count`; tests assert {entries:3, statements:1, payments:1, transfers:2, recurringRules:1, reconciliations:1} and {statements:1}, and a 204 for a free account)
- met: F4: an attachment or note whose target is missing from the table of its entity type is a 400 naming entityId, for every accepted type; existing targets are accepted; a batch with one dangling target writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])` with a repository map per entity type; tests loop over every type for both routes, include a cross-table id, and check that the batch leaves total 0)
- met: Existing tests updated only where they asserted the old behaviour, and new tests added for the four findings (invoice-lifecycle outstanding 4000 -> 0 and the second pending payment now 422; reconciliation complete tests now seed a matching entry; new test/modules/audit-findings.test.ts covers all four findings)
- NOT met: Documentation kept in step with the behaviour (README.md and the payments and reconciliations openapi.ts files are updated, but the diff has no openapi change for the invoice balance schema (pendingCents), the account DELETE 409 counts, or the 400 on attachment/note create)

Questions a reviewer would ask:

- Is `entries.occurred_at` always a bare date? The live balance uses `e.occurred_at <= r.as_of` as a string comparison. If entries can carry a time part, an entry on the as-of day would be excluded. Does this match what `actualBalance` did before?
- Can a pending payment's `amountCents` (or `invoiceId`) be changed through PATCH? If so, that path is not covered by the new `pendingCents` check, and pending payments could again exceed the invoice total.
- Why do transfer deletes remove the entries through `repos.entries.delete` without audit or event records for those entries? Is that intended, given the instruction to audit 'as today'?
- Do the TS client and CLI have an InvoiceBalance type or output that needs `pendingCents`?
- Are the openapi schemas for the invoice balance, the account delete and the attachment/note create meant to be updated in this change?

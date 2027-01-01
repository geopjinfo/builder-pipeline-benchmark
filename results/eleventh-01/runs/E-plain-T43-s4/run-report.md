# Run E-plain-T43-s4

Arm E-plain (builder-pipeline-plain) · task T43 (integrity-audit) · seed 4 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 443/443 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 33 | record.json turns |
| Wall time (agent) | 9.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 64 / 21694 / 2371887 / 97937 | record.json tokens |
| Cost | $0.85 | record.json costUsd (harness transcript) |
| Diff | +404 −60 in 27 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/modules/entity-targets.ts, src/modules/invoices/repository.ts, src/modules/reconciliations/repository.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.36 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 32 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.85 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.72 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: the code matches each stated behaviour, the new tests exercise them, and the touched docs agree with the code. The remaining risks are not covered by the diff: a possible payment-update bypass of the cap, the transfer delete skipping the entry delete path, and the per-row live-balance query in reconciliation lists.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Pending payment amount may still be changeable after creation | **unanchored** | The cap is enforced only in create. The diff does not touch PaymentService.update. If PATCH /payments/:id accepts amountCents or invoiceId on a pending payment, the 'never exceed the invoice total' invariant can be broken after creation. Nothing in the diff or tests shows that update is closed off. |
| P2 | Transfer delete bypasses the entry delete path | `this.deps.repos.entries.delete(entryId);` | The repository delete is called directly, so any checks, audit rows or `entry.deleted` events that EntryService.delete produces are skipped. Downstream consumers of the outbox never learn that the two entries are gone. If an entry is tagged or referenced by an attachment or note, the delete may hit a foreign key and return a 500, which is the class of failure Finding 3 is meant to close. Neither case is tested. |
| P2 | Live balance is computed for every reconciliation before filtering and paging | `FROM (SELECT r.*, ${liveBalance} AS live FROM reconciliations r)) AS reconciliations`;` | The derived table runs a correlated SUM per reconciliation row, and the WHERE, ORDER BY and LIMIT apply after it. List and count cost grows with the whole table instead of the page. This is acceptable at small scale but worth a note. |
| P2 | Stored status and numbers are now stale for non-completed rows | `const source = `(SELECT id, account_id, ... CASE WHEN status = 'completed' THEN actual_cents ELSE live END AS actual_cents` | Only the repository read path is corrected. Anything that reads the reconciliations table directly (reports, exports, other modules, SQL) sees outdated actual, difference and status for open or matched rows. The diff does not show whether such readers exist. |
| nit | The derived table is aliased with the real table name | `) AS reconciliations`;` | Shadowing the table name keeps the existing WHERE and column strings working, but it makes the queries easy to misread. The `default:` branch in createTarget also silently maps any unknown entity type to an entry. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing a non-zero difference is a 409 invalid_transition with from/to (`const allowed = { completed: ['matched'] } as Record<string, string[]>;`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, invalid_transition and details {from:'open', to:'completed'})
- met: F1: until completed, every read (single and list) follows the ledger for entries dated on or before as_of, whether created, changed, moved by date or account, deleted or written by a transfer (`CASE WHEN status = 'completed' THEN actual_cents ELSE live END AS actual_cents` with `live` a live SUM over entries; findById, findByIds and list all read FROM ${source}; test 'shows entry changes of every kind on a read and in a list' covers create, date move, account move, delete and transfer, plus the status filter)
- met: F1: a completed reconciliation is frozen and update, delete and refresh are refused as invalid transitions (`this.assertNotCompleted(existing, 'updated' | 'deleted' | 'refreshed')`; the completed branch reads stored numbers; setStatus now persists `actual_cents = ?, difference_cents = ?`; test 'freezes a completed reconciliation...' adds a later entry and checks the numbers did not move)
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed' (200, 200, 204))
- met: F2: settled plus pending payments never exceed the invoice total; a refused payment returns amount_exceeds_balance with remainingCents and amountCents (`const remaining = invoice.totalCents - paidCents(...) - pendingCents(...); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents);` now inside the transaction; test asserts details {remainingCents: 2000, amountCents: 2500})
- met: F2: balance reports paidCents, pendingCents and outstandingCents (total less both) alongside existing fields (`pendingCents,\n outstandingCents: invoice.totalCents - paidCents - pendingCents`; updated invoices.test deepEqual)
- met: F2: a failed or deleted payment frees its amount (pendingCents counts only status = 'pending'; test 'frees the amount when a payment fails or is deleted...' checks outstandingCents returns to 5000)
- met: F2: a settled payment cannot be deleted (invalid transition from settled) (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`; test 'refuses to delete a settled payment')
- met: F3: deleting a transfer removes its two entries in the same operation, audited as before (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId);` inside the same transaction as the audit record; test compares balances before and after, expects 404 on both entries and checks audit actions)
- met: F3: deleting an account that other rows point at is refused with has_dependents and per-kind counts under the named keys; zero counts omitted; transfers counted from either side; an unreferenced account is still deleted (`dependentTables` with `['transfers', 'transfers', ['from_account_id', 'to_account_id']]` and `if (count > 0) counts[label] = count;`; tests assert {entries:3, statements:1, payments:1, transfers:2, recurringRules:1, reconciliations:1}, {statements:1}, and a 204 for a free account)
- met: F4: attachments and notes with a target that does not exist in the table of their entity type are a 400 naming entityId, for every type each accepts; existing targets still accepted; a batch with one dangling target writes nothing (`assertTargetExists(this.deps.repos, input.entityType, input.entityId, 'attachment' | 'note')` throws ValidationError with `{ path: 'entityId', ... }`; tests loop over every type for both resources, check the wrong-table case, and check that a dangling batch leaves a total of 0)
- met: Existing tests kept or updated only where they asserted old behaviour; docs kept in step; tests added for all four findings (README, ARCHITECTURE and ERROR_CODES edits; new test/modules/audit-findings.test.ts covers the four findings; changed tests fix up fixtures that created several pending payments or dangling targets)

Questions a reviewer would ask:

- [object Object]
- [object Object]
- [object Object]
- [object Object]
- [object Object]

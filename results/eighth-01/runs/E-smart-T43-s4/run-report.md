# Run E-smart-T43-s4

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 4 · manifest 9d732c413b059799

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
| Turns | 16 | record.json turns |
| Wall time (agent) | 10.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 28 / 5883 / 498922 / 36692 | record.json tokens |
| Cost | $0.89 | record.json costUsd (harness transcript) |
| Diff | +403 −50 in 26 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, logs/tasks/75274d89-59f0-4d33-9508-6a6a065cb50e.md, src/modules/reconciliations/repository.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.3 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 41 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.89 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.20 · module-builder 0.56 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings with a live-read SQL view for reconciliations, a pending-aware payment cap, transfer-entry cascade with account dependents counts, and target-existence checks. Each point is anchored by new tests, and the docs were updated. The remaining concerns are a hardcoded entity-type map, the raw-repository entry delete, duplicated balance logic, and a stray task log file.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Target-existence lookup is a hardcoded five-type map that hides non-exhaustiveness | ``const repos: Record<string, { exists(id: string): boolean }> = { account: ..., entry: ..., invoice: ..., payment: ..., counterparty: ... }; if (!repos[entityTy` | Typing the map as Record<string, ...> means the compiler will not flag an entity type the schema accepts that has no entry here. Such a type would be refused as 'does not exist' even when the row is there. The same block is also copied into both services and rebuilt on every call. |
| P2 | Transfer delete removes entries through the raw repository, bypassing the entry delete path | ``this.deps.repos.entries.delete(entryId);`` | Deleting through the repository skips whatever the entry service does on delete, such as an entry.deleted audit record or event, or cleanup of tag links. Notes and attachments pointing at those entries are left dangling, which is the kind of inconsistency finding 4 is about. The task says only the transfer delete is audited 'as today', but webhook consumers watching entries will see them vanish silently. |
| P2 | Live balance logic is duplicated in SQL instead of reusing actualBalance | ``COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0) END AS actual_cents`` | refresh still calls `reconciliations.actualBalance(existing.accountId, existing.asOf)`. If that function filters or compares dates differently, the live read and refresh will disagree. The change gives no sign the two were checked against each other. Every list or count query now also evaluates a correlated subquery per reconciliation row. |
| nit | Task prompt copied into the repository | ``diff --git a/logs/tasks/75274d89-59f0-4d33-9508-6a6a065cb50e.md b/logs/tasks/75274d89-59f0-4d33-9508-6a6a065cb50e.md`` | It is an unrelated artifact, not part of the service, docs or tests, and it also carries a tooling instruction line. |
| nit | Entity-type coverage in the new tests is incomplete and one assertion is awkward | ``for (const entityType of ['entry', 'invoice', 'payment', 'counterparty'])` and `{ ...(await call('GET', `/accounts/${id}/balance`)).json(), balanceCents: 0, en` | Attachments are never tested with 'account', and notes never with 'payment', although the task says every accepted type. The balance assertion issues a second request just to spread it, which is a roundabout way to check balanceCents and entryCount. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; a non-zero difference is refused as invalid_transition (409) with from and to (`const allowed = {"completed":["matched"]} as Record<string, string[]>;`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, invalid_transition and details {from:'open', to:'completed'})
- met: F1: until completed, every read (single and list) shows the live ledger: actual balance, difference and open/matched status follow entries on or before the date, including created, changed, moved (date or account), deleted and transfer-written entries (`COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0)` is used in findById, findByIds and list through `liveReconciliations`; test 'shows the live ledger on every read until completed' covers patch of amount, date and account, delete, transfer, and the status filter)
- met: F1: a completed reconciliation is frozen, and update, delete and refresh are refused as invalid_transition (`CASE WHEN r.status = 'completed' THEN r.actual_cents`; `this.assertNotCompleted(existing, 'updated'|'deleted'|'refreshed')`; `UPDATE reconciliations SET actual_cents = ?, difference_cents = ?, status = ?...` freezes the numbers at completion; test 'freezes a completed reconciliation...')
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed' (200, 200, 204))
- met: F2: settled plus pending payments never exceed the invoice total; refusal uses the catalogue code with remainingCents and amountCents (`const outstanding = invoice.totalCents - ...sumForInvoice(invoice.id, 'settled') - ...sumForInvoice(invoice.id, 'pending'); if (input.amountCents > outstanding) { throw new AmountExceedsBalanceError(outstanding, input.amountCents);`; test asserts details {remainingCents:2000, amountCents:2500})
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents (total less both) alongside existing fields (`pendingCents,\n outstandingCents: invoice.totalCents - paidCents - pendingCents,`; invoices.test updated to include `pendingCents: 0`)
- met: F2: a failed or deleted payment frees its amount (The check sums only 'settled' and 'pending' rows; test calls /fail then DELETE and checks pendingCents and outstandingCents return)
- met: F2: a settled payment cannot be deleted; refused as invalid transition from settled (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`; test 'refuses to delete a settled payment')
- met: F3: deleting a transfer removes its two entries in the same operation, balances and counts return, entries unreadable, delete still audited (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { if (entryId) { this.deps.repos.entries.delete(entryId); } }` inside the existing `transaction(...)` before `audit.record`; test checks balances, entryCount 0 and 404 on both entries)
- met: F3: deleting an account with referencing rows is refused with has_dependents and per-kind counts under the named keys, non-zero only, transfers counted on either side; an unreferenced account is still deleted (`['transfers', 'SELECT COUNT(*) ... WHERE from_account_id = ? OR to_account_id = ?', 2]` and `if (count > 0) counts[key] = count;`; tests assert {entries:1, statements:1, payments:1, transfers:1, recurringRules:1, reconciliations:1}, the source-side case, and the plain 204)
- met: F4: attachment or note with a nonexistent target in its entity type's table is a 400 naming entityId, for every accepted entity type (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', message: `${entityType} does not exist` }])`, with the lookup keyed by type; test loops four types for each and also checks a cross-table id is refused. Completeness depends on the schema enum matching the five-entry map (see questions).)
- met: F4: an existing target is accepted as today; a batch with one dangling target writes nothing (test 'accepts a target that exists...' (201s); test 'writes nothing from a batch with one dangling target' checks totals of 0 for both /attachments and /notes)
- met: Existing tests updated only where they asserted the old behaviour; docs kept in step; tests added for the four findings (README and docs/ERROR_CODES.md edits; new test/modules/ledger-audit.test.ts; the edited tests either need a real target or fit the new rules (invoice-lifecycle outstanding 0, second payment 422))

Questions a reviewer would ask:

- Which entity types do the attachment and note schemas accept, and does each have an entry in the lookup map? Is there a test that fails if a type is added without one?
- Can a pending payment's amountCents or invoiceId be changed through PATCH? If so, does that path enforce the settled-plus-pending cap?
- Does `actualBalance` use the same account and date filter as the live SQL (including how occurred_at compares with as_of when entries carry a time part)? Do reports or other modules read the reconciliations table directly rather than through this repository?
- Why were the transfer's entries deleted through the entries repository and not the entry service? Should entry.deleted audit or events, tag links, and notes or attachments on those entries be handled?
- Are there existing rows with over-promised pending payments? If so, remainingCents can now come out negative on the next create attempt.

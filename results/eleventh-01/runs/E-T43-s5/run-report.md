# Run E-T43-s5

Arm E (builder-pipeline) · task T43 (integrity-audit) · seed 5 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 456/456 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 3 | record.json turns |
| Wall time (agent) | 10.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 6 / 3000 / 176762 / 7478 | record.json tokens |
| Cost | $1.24 | record.json costUsd (harness transcript) |
| Diff | +509 −69 in 31 files | record.json diff |
| Scope | superset; extra files: src/cli/commands/accounts.ts, src/modules/attachments/openapi.ts, src/modules/invoices/repository.ts, src/modules/notes/openapi.ts, src/modules/payments/openapi.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts; forbidden touched: none; patch size ratio 2.93 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 14 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 13 tests); test/modules/payments.test.ts (16 to 23 tests); test/modules/reconciliations.test.ts (12 to 17 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 61 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.24 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.22 · module-builder 0.77 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/ledger-audit-fixes.md | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/accounts.test.ts; test/modules/transfers.test.ts | grader.json visibleTestsExtended |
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

Summary: The change covers all four findings with focused code, including live reconciliation reads, a cap on pending plus settled payments, transfer-entry removal on delete, per-kind account dependents, and entity-existence checks for notes and attachments. The tests exercise each behaviour and the README and openapi text match the code. The open risks are a possible unguarded payment-update path, stale stored reconciliation columns for other readers, the query cost of the live relation, and a lifecycle test that no longer covers the paid-invoice 409.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Payment amount or invoice changes may bypass the new cap | **unanchored** | Only `create` gets the settled+pending check. If PATCH /payments/:id accepts amountCents or invoiceId on a pending payment, a payment could be raised past the invoice total after creation. The diff does not show the update path, so I cannot tell whether it is already immutable or guarded. |
| P2 | Cap check reads invoice outside the transaction and an existing lifecycle test lost its coverage | ``const remaining = invoice.totalCents - this.deps.repos.invoices.paidCents(invoice.id) - this.deps.repos.invoices.pendingCents(invoice.id);` and, in the test di` | `invoice.totalCents` comes from a read made before the transaction opens. This is harmless in synchronous SQLite but inconsistent with the amounts being read inside it. The lifecycle test used to cover a payment against an already-paid invoice (409). It was rewritten to the 422 path, so that behaviour is no longer asserted anywhere in the diff. |
| P2 | Live relation runs a correlated SUM per row on every read, count and filter | ``ELSE COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0) END AS live_actual`` | The list and its COUNT(*) both evaluate this for every reconciliation, and the status filter can only be applied after computing it. It is correct, but it scales with reconciliations times entries. No index on entries(account_id, occurred_at) is added or referenced. |
| P2 | Other readers of the stored reconciliation columns may now disagree with the API | ``const columns = 'id, account_id, statement_id, as_of, expected_cents, note, actual_cents, difference_cents, status, completed_at, created_at, updated_at';` (st` | Only the reconciliation repository was moved to the live relation. Any report, count or other query that reads `reconciliations.status` or `difference_cents` directly would show stale values for rows that are not completed. The diff does not show whether such readers exist. |
| nit | Transfer delete removes entries through the repository, not the entry service | ``this.deps.repos.entries.delete(entryId);`` | No entry.deleted audit row or event is emitted for the two entries, only transfer.deleted. This matches 'audited as today' but is worth a deliberate decision. |
| nit | Argument arity chosen by sniffing the SQL string | ``where.includes('OR') ? [id, id] : [id]`` | Fragile coupling between the WHERE text and its parameters. A params array in the `kinds` tuple would be clearer. |
| nit | Refresh doc comment is now confusing | ``/** Reads the ledger balance again and stores it (reads are live regardless; completed rows are refused). */`` | Refresh no longer changes what any read shows, so its purpose is unclear for the stored columns. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a nonzero difference is refused as 409 invalid_transition with from/to in details (`const allowed = {"completed":["matched"]}`; test 'refuses to complete a reconciliation that is not matched' asserts 409, invalid_transition and details { from: 'open', to: 'completed' })
- met: F1: while not completed, every read (single and list) shows live actual balance, difference and open/matched status from all entries of the account dated on or before asOf, across create, update, move date, move account, delete, batch and transfer (`live_actual ... SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of`; findById, findByIds and list all read FROM ${liveRelation}; test 'shows the live ledger on every read while not completed' and 'follows transfers on both accounts')
- met: F1: a completed reconciliation is frozen, and update, delete and refresh are refused as invalid transition (`assertNotCompleted(existing, 'updated'|'deleted'|'refreshed')`; `complete()` stores actual_cents and difference_cents; test 'keeps a completed reconciliation frozen and refuses update, delete and refresh')
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (Guards only fire on status 'completed'; the test PATCHes a matched row and gets 200)
- met: F2: settled plus pending never exceed the invoice total; a payment that would is refused with the amount-exceeds code, with remainingCents and amountCents in details (`const remaining = invoice.totalCents - paidCents(...) - pendingCents(...); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents)`; tests assert 422 amount_exceeds_balance and { remainingCents: 400, amountCents: 500 })
- met: F2: the invoice balance reports paidCents, pendingCents and outstandingCents = total - settled - pending alongside existing fields (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; test 'reports paid, pending and outstanding on the invoice balance')
- met: F2: a failed or deleted payment frees its amount; a settled payment cannot be deleted (invalid transition from settled) (Only status = 'pending' and settled are summed; `throw new InvalidTransitionError('Payment', 'settled', 'deleted')`; tests 'frees the amount of a failed or deleted payment' and 'refuses to delete a settled payment')
- met: F3: deleting a transfer removes its two entries in the same operation, audited as today (Inside the existing `transaction(...)`: `for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { if (entryId) this.deps.repos.entries.delete(entryId); }`; test 'removes both entries of a transfer when it is deleted' checks balances, entryCount, 404 on the entries and audit actions)
- met: F3: deleting an account that rows point at is refused with the dependents code and one count per kind under entries, statements, payments, transfers, recurringRules and reconciliations (non-zero only; transfers counted by source or destination); an unreferenced account is still deleted (`['transfers', 'transfers', 'from_account_id = ? OR to_account_id = ?']` and the other kinds in `dependents()`; tests per kind, 'counts a transfer by its destination account', the multi-kind test and 'deletes an account nothing points at')
- met: F4: an attachment or note whose target does not exist in its entity type's table is a 400 validation error naming entityId, for every accepted type; an existing target is accepted; a batch with one dangling target writes nothing (`throw new ValidationError('Invalid note', [{ path: 'entityId', ... }])` with per-type repositories (attachments: entry, invoice, payment, counterparty; notes: account, entry, invoice, counterparty); parametrised tests per type including batch and a list total of 1)
- met: Existing tests updated only where they asserted the old behaviour; documentation kept in step; tests added for the four findings (README, openapi summaries and CLI description updated; new tests in accounts, attachments, notes, payments, reconciliations and transfers; fixtures changed so targets exist; hidden tests 17/17 and 0 regressions)

Questions a reviewer would ask:

- Is occurred_at stored as a plain date or a timestamp? If it is a timestamp, does `e.occurred_at <= r.as_of` include entries on the as-of day, and does it match the existing actualBalance comparison?
- Can a pending payment be updated (amountCents, invoiceId)? If so, where is the cap enforced?
- Does anything outside the reconciliation repository (reports, summaries, the events or webhook payloads) read the stored status or difference of non-completed reconciliations?
- Is the removed paid-invoice 409 payment case covered elsewhere now that the lifecycle test scenario was rewritten?
- Should deleting a transfer's entries emit entry.deleted events, or is transfer.deleted alone intended?
- Does a batch create run each item inside a single transaction so that an in-batch dangling target rolls back earlier items (the tests suggest yes)?

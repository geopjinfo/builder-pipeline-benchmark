# Run E-smart-T43-s2

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 2 · manifest 25212c4fc0d984b3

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
| Turns | 20 | record.json turns |
| Wall time (agent) | 12.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 36 / 7502 / 788182 / 52642 | record.json tokens |
| Cost | $1.05 | record.json costUsd (harness transcript) |
| Diff | +421 −50 in 30 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, logs/tasks/6f8e00f1-5d00-4f71-ad93-297e83d20042.md, src/modules/reconciliations/repository.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.39 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 50 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour: the list is the plan, no planner; touches accounts, attachments, invoices, notes, payments, reconciliations, transfers. | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.05 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.29 · module-builder 0.52 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings with correct, mostly well-tested logic: it derives live reconciliation numbers at read time, freezes the stored numbers at completion, counts pending payments inside the write transaction, and cascades transfer deletes. The remaining risks are an unguarded payment update path, silent entry deletion on transfer delete that skips audit, events and dependents, and a few unexercised entity types in the tests.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Payment update path is not guarded against exceeding the invoice total | **unanchored** | The over-allocation check was added only in `create` (`if (input.amountCents > remaining)`). The diff does not touch `PaymentService.update`. If a pending payment's `amountCents` or `invoiceId` can be PATCHed, the invariant 'settled and pending never exceed the total' can still be broken after creation. Batch create appears to go through the same check, but update is not visible. The author should show that update cannot change either field, or add the same in-transaction check. |
| P2 | Transfer delete removes the entries through the repo only, with no entry audit or event | `this.deps.repos.entries.delete(entryId);` | Entries deleted through the entry service presumably record an audit row and publish an `entry.deleted` event, and may check dependents such as tags, attachments and notes. Here the two entries disappear silently, so consumers of the outbox and the audit log see a transfer deletion but no entry deletions. Rows pointing at those entries (attachments, notes, tag links) become dangling, which is the same class of defect finding 4 closes. The task says 'audited as today', so this may be intended, but it should be a stated decision. |
| P2 | The live reconciliation view computes a per-row SUM over entries inside a derived table | `COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = reconciliations.account_id AND e.occurred_at <= reconciliations.as_of), 0)` | The aggregate sits inside a nested subquery that `list` filters, counts and sorts from. Whether SQLite pushes the WHERE or LIMIT down before evaluating the sums depends on flattening of a CASE-derived column. `COUNT(*)` over the view also evaluates the sums, since `status` and `actual_cents` are derived. CONVENTIONS section 6 has query budgets. This is correct but may scan the whole entries range per list call, and no test checks the budget. Also, `occurred_at <= as_of` is a string comparison, so the date and timestamp formats must match the old `actualBalance`; the diff does not show that they do. |
| P2 | Tests leave some entity types and audit points unasserted | `for (const entityType of ['entry', 'invoice', 'payment', 'counterparty']) {` | The attachment dangling test omits 'account', and the note test omits 'payment'. If either type is accepted by its schema, the 'every entity type' requirement is not exercised for it. The transfer-delete test does not assert the audit record or the entry count, and the reconciliation test does not cover an update of expectedCents or asOf on an open reconciliation. |
| nit | Duplicated assertTargetExists in two services, and a lookup that silently rejects unmapped types | `if (!repos[entityType]?.exists(entityId)) {` | The same map and check are copy-pasted into the attachment and note services. A shared helper would keep them from drifting. If an entity type exists in the enum but not in the map, a valid target is reported as nonexistent, with a misleading message, instead of failing loudly. |
| nit | Invoice total read outside the transaction that checks it | `return transaction(this.deps.db, () => {
      const remaining = invoice.totalCents - ...` | The sums are now read inside the write transaction, but `invoice.totalCents` was loaded before it. An invoice total change between the two would use a stale total. This is minor if invoice totals are frozen once payments exist. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a non-zero difference is 409 invalid_transition with from/to in details (`const allowed = {"completed":["matched"]}`; test 'refuses to complete while the difference is not zero' asserts 409, `invalid_transition` and details `{ from: 'open', to: 'completed' }`. The status checked comes from the live read, so it reflects the current ledger.)
- met: F1: while not completed, single reads and list reads show the live actual balance, difference and status, following created, changed, moved (date or account), deleted and transfer-written entries (The `live` subquery is used by findById, findByIds and list: `COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = reconciliations.account_id AND e.occurred_at <= reconciliations.as_of), 0)`. Test 'shows the live ledger on single and list reads' covers PATCH of the date and account, DELETE, and a list read. 'follows transfer entries' covers transfers. Because it is derived at read time, no write path has to remember to update it.)
- met: F1: a completed reconciliation is frozen, and update, delete and refresh of it are refused as invalid transition; a non-completed one can still be updated, refreshed and deleted (`assertNotCompleted(this.get(id), 'updated'|'deleted'|'refreshed')`. `live` keeps stored numbers when `status = 'completed'`. `setStatus` now writes `actual_cents = ?, difference_cents = ?`, so the live numbers are frozen at completion. Test 'freezes a completed reconciliation' covers PATCH, DELETE and refresh returning 409, plus 200/200/204 on an open one.)
- met: F2: settled plus pending never exceed the invoice total; refusal uses amount_exceeds_balance with remainingCents (total - settled - pending) and amountCents (In the transaction: `const remaining = invoice.totalCents - sumForInvoice(invoice.id,'settled') - sumForInvoice(invoice.id,'pending'); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents)`. The test asserts details `{ remainingCents: 500, amountCents: 600 }`. The create path is covered; an amount-changing update path is not visible (see findings).)
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents (total less both) alongside the existing fields (`outstandingCents: invoice.totalCents - paidCents - pendingCents` with `pendingCents` added to InvoiceBalance. Tests in invoices.test.ts and invoice-lifecycle.test.ts were updated.)
- met: F2: a failed or deleted payment frees its amount; a settled payment cannot be deleted (invalid transition from settled) (`if (existing.status === 'settled') throw new InvalidTransitionError('Payment', existing.status, 'deleted')`. Pending is summed only for status 'pending', so fail and delete free the amount. The tests assert `outstandingCents` 1500 after fail and 1000 after delete, and 409 with `details.from === 'settled'`.)
- met: F3: deleting a transfer removes its two entries in the same operation, balances and counts return to before, entries unreadable, delete still audited (Inside the same `transaction`: `this.deps.repos.transfers.delete(id); for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { if (entryId) this.deps.repos.entries.delete(entryId); }`, with `audit.record('transfer.deleted')` unchanged. The test compares balances before and after and expects 404 on both entries. Entry counts are not asserted directly, but equal balances plus 404 on both ids cover it.)
- met: F3: deleting an account that other rows point at is has_dependents 409 with counts under entries, statements, payments, transfers, recurringRules, reconciliations (only non-zero; transfers counted for source or destination); a free account is still deleted (`dependents()` loops over six count queries, with `transfers` using `from_account_id = ? OR to_account_id = ?` and only non-zero counts added. The test asserts `{ entries: 1, statements: 1, payments: 1, transfers: 1, recurringRules: 1, reconciliations: 1 }`, a source-side transfer, and 204 for a free account.)
- met: F4: creating an attachment or note whose target does not exist is 400 with details naming entityId, for every entity type each accepts; existing targets accepted; a batch with one dangling target writes nothing (`assertTargetExists` throws `ValidationError(..., [{ path: 'entityId', ... }])` from both services. Tests cover each type, and the batch tests assert 400 and total 0. Whether the map covers every enum member of each entity type cannot be confirmed from the diff (see questions).)
- met: Existing tests updated only where they asserted the old behaviour; documentation kept in step; tests added for the four findings (Edits to existing tests are fixture changes (valid targets, matched reconciliations, payment totals) and the expected-shape change for balance. test/audit/finding1..4 were added. README, CONVENTIONS and ERROR_CODES were updated.)

Questions a reviewer would ask:

- Can a pending payment's amountCents or invoiceId be changed through PATCH? If so, where is the over-allocation check applied?
- Which entity types do the attachment and note schemas accept? Does the map in assertTargetExists cover all of them, including types the tests skip (account for attachments, payment for notes)?
- Is it intended that deleting a transfer's entries bypasses the entry audit and outbox events and any dependents check on entries (tags, attachments, notes)?
- Does the live reconciliation predicate (`occurred_at <= as_of`) match the old `actualBalance` exactly, and what is the query plan for `list` on a large entries table?
- Does `transaction()` use BEGIN IMMEDIATE, so the moved payment check and the account dependents check are race-safe as CONVENTIONS requires?

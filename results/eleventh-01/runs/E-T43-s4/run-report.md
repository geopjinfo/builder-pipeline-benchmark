# Run E-T43-s4

Arm E (builder-pipeline) · task T43 (integrity-audit) · seed 4 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 454/454 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 14 | record.json turns |
| Wall time (agent) | 22.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 24 / 6699 / 567066 / 56209 | record.json tokens |
| Cost | $2.31 | record.json costUsd (harness transcript) |
| Diff | +613 −80 in 37 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/modules/accounts/openapi.ts, src/modules/accounts/service.ts, src/modules/attachments/openapi.ts, src/modules/entries/repository.ts, src/modules/invoices/repository.ts, src/modules/notes/openapi.ts, src/modules/payments/openapi.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts, src/modules/transfers/openapi.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 3.52 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 16 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 15 tests); test/modules/payments.test.ts (16 to 21 tests); test/modules/reconciliations.test.ts (12 to 20 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 98 | record.json toolCalls |
| Track reported | Track: ADDITIVE — four cross-module fixes in existing modules, with no new route, table, dependency or catalogue code. | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 2.31 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.26 · module-planner 0.51 · module-builder 0.94 · invariant-auditor 0.23 | transcript, by parent_tool_use_id |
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

Summary: The change covers all four findings, with the reconciliation reads derived live and completed rows frozen, pending payments counted under the invoice total, dependents counted in the delete transaction, and target existence checked for notes and attachments. The tests exercise the expected behaviour well; the main reservations are the per-row cost of the repeated live subquery, the duplicated live-balance SQL, and the unseen guard for refreshing a completed reconciliation.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Live balance subquery repeated five times per row on every reconciliation read | ``CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE ${LIVE} END AS actual_cents,
  CASE WHEN r.status = 'completed' THEN r.difference_cents ELSE r.expect` | LIVE is a correlated SUM over entries and appears several times per row. It also runs for every row before the status filter and LIMIT apply, so list cost grows with the number of reconciliations times the entries scanned. The query-budget test counts statements, not work. |
| P2 | Two independent implementations of the live balance rule | ``const live = '(SELECT COALESCE(SUM(e.amount_cents), 0) FROM entries e WHERE e.account_id = reconciliations.account_id AND e.occurred_at <= reconciliations.as_o` | The same rule is also in reconciliations/repository.ts as LIVE, and reads already derive the numbers. The write-through in entries/repository.ts adds a second copy that must be kept identical by hand, plus an extra UPDATE on every entry write, for storage nobody reads except the test's raw check. |
| P2 | Transfer deletion removes entries through the repository, bypassing entry audit and events | ``this.deps.repos.entries.delete(entryId);`` | The task says only that the transfer delete is audited as today, so this is allowed. But no entry.deleted audit row or domain event is written for the two removed entries, so webhook consumers and the audit log lose the fact that those entries disappeared. |
| P2 | Invoice is read outside the transaction that checks the amount | ``return transaction(this.deps.db, () => {
      // Settled and pending payments both count; ... const remaining = invoice.totalCents - ...`` | The sums are re-read inside the transaction, but `invoice.totalCents` and the invoice state come from a read before it. A concurrent change to the invoice could slip past the check. |
| nit | Param count inferred by string-searching the SQL condition | ``const params = condition.includes('OR') ? [id, id] : [id];`` | Brittle. Declare the parameter count in the tuple instead. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing a non-matched one is 409 invalid_transition with from/to in details (`const allowed = {"completed":["matched"]}`; the status is re-read inside the transaction. Test 'refuses to complete an open reconciliation and completes a matched one once' asserts details `{ from: 'open', to: 'completed' }`.)
- met: F1: reads of a non-completed reconciliation (alone or in a list) follow every entry of the account dated on or before its date (create, change, move date or account, delete, transfer) (`CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE ${LIVE} END AS actual_cents` in LIVE_SOURCE, used by findById, findByIds and list. Tests 'follows an entry moved across the as-of date and across accounts, and a deleted entry', 'keeps both accounts in step with a transfer and its deletion' and 'derives live numbers at read time even for a writer that bypasses the entries repository'.)
- met: F1: a completed reconciliation is frozen; update, delete and refresh are refused as invalid transition; a non-completed one can still be updated, refreshed and deleted (`this.assertNotCompleted(existing, 'updated')` and `this.assertNotCompleted(existing, 'deleted')`; `AND status <> 'completed'` on the refresh UPDATE; tests 'freezes a completed reconciliation...' and 'still updates, refreshes and deletes a reconciliation that is not completed'. The refresh 409 guard is not visible in the diff; only the test shows it.)
- met: F2: settled plus pending payments never exceed the invoice total; an excess payment is refused with amount_exceeds_balance, details remainingCents and amountCents (`const remaining = invoice.totalCents - ...sumForInvoice(invoice.id, 'settled') - ...sumForInvoice(invoice.id, 'pending'); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents)`, inside the transaction. Test 'counts pending payments against the invoice total'.)
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents (total less both) (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; test 'reports the balance with no payments'.)
- met: F2: a failed or deleted payment frees its amount; a settled payment cannot be deleted (invalid_transition from settled) (`if (existing.status === 'settled') throw new InvalidTransitionError('Payment', existing.status, 'deleted')`; tests 'counts settled and pending together and excludes failed', 'frees the amount when a pending payment is deleted' and 'refuses to delete a settled payment and keeps its entry'.)
- met: F3: deleting a transfer removes its two entries in the same operation; balances and counts return to before; audited as today (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId)` inside the transaction; the transfers test asserts 404 on both entries, balance 0, entryCount 0 and audit actions ['transfer.created','transfer.deleted'].)
- met: F3: deleting an account that other rows point at is 409 has_dependents with counts under entries, statements, payments, transfers, recurringRules, reconciliations (non-zero only; transfers counted as source or destination); unreferenced accounts still delete (`['transfers', 'transfers', '(from_account_id = ? OR to_account_id = ?)']`, `if (count > 0) counts[key] = count`; the count now runs inside the transaction; tests 'refuses to delete an account referenced by each kind of dependent' and 'reports exact counts of every dependent kind and deletes an unreferenced account'.)
- met: F4: attachment or note whose target does not exist in its entity type's table is a 400 validation_error on entityId, for every accepted entity type; existing targets accepted; a batch with one dangling target writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])` and the same for notes, with per-type existence maps (attachments: entry, invoice, payment, counterparty; notes: account, entry, invoice, counterparty). Per-type tests plus 'writes nothing from a batch with one dangling target'.)
- met: Existing tests updated only where they asserted the old behaviour; docs kept in step; tests added for all four findings (The updated invoice-lifecycle, payments, client, CLI and helper tests reflect the new behaviour. README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and openapi fragments are updated. New tests are in the accounts, attachments, notes, payments, reconciliations and transfers test files.)

Questions a reviewer would ask:

- Can a pending payment's amountCents be changed by PATCH? If so, is that path checked against settled plus pending, since the diff only guards create?
- Where is the 409 for refreshing a completed reconciliation enforced? The diff changes the refresh repository UPDATE, but I see no service-level guard, only the test.
- Is the write-through into the stored reconciliation columns needed by anything other than the test that reads the raw table?
- Was it intended that entries removed by a transfer delete emit no entry audit rows or events?
- Is the index on entries covering (account_id, occurred_at)? The list query runs the correlated sum per reconciliation row.

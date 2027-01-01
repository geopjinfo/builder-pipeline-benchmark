# Run B-T43-s5

Arm B (plain) · task T43 (integrity-audit) · seed 5 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 445/445 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 28 | record.json turns |
| Wall time (agent) | 8.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 56 / 24723 / 2052107 / 103417 | record.json tokens |
| Cost | $0.87 | record.json costUsd (harness transcript) |
| Diff | +397 −73 in 26 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/modules/reconciliations/repository.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.39 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 17 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 15 tests); test/modules/payments.test.ts (16 to 20 tests); test/modules/reconciliations.test.ts (12 to 16 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 27 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.87 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.68 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/accounts.test.ts; test/modules/transfers.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close the four audit findings: live reconciliations, pending payments, transfer and account deletes, attachment and note targets | record.json agentCommits |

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

Summary: The change closes all four findings: live reconciliation reads with a freeze on completion, pending payments counted against the invoice total, transfer deletes that remove their entries, per-kind account dependents counts, and existence checks for attachment and note targets. Every point in the task prompt is met, with tests for each. The remaining concerns are minor: the repeated correlated subquery, the removed completed guard in setActual, the check outside the transaction, and a possibly unguarded payment update path.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Live balance subquery repeated three times per row, for every list and count | ``CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE ${liveBalance} END AS actual_cents, ... r.expected_cents - ${liveBalance} ... WHEN r.expected_cents =` | Each non-completed row runs the correlated SUM up to three times, once for every read and again in the COUNT(*) of list. The view sums over all of the account's entries up to the date. Correctness is fine, but the cost grows with entries times reconciliations. A single computation (a join or a CTE) would be cheaper. |
| P2 | Repository setActual lost its guard for completed rows | ``const status: Reconciliation['status'] = differenceCents === 0 ? 'matched' : 'open';` (was: `existing.status === 'completed' ? 'completed' : ...`)` | Freezing now relies only on the service refusing refresh. Any other caller of setActual could overwrite a completed row's stored numbers and downgrade its status. The repository no longer defends the invariant that completed rows are frozen. |
| P2 | Existence check runs outside the transaction | ``this.assertEntityExists(input.entityType, input.entityId);\n    return transaction(this.deps.db, () => {`` | The check and the insert are not atomic. The risk is small with a synchronous SQLite driver, but the check would be more natural inside the transaction, and it would be correct if the driver ever changed. |
| P2 | Stored columns of non-completed reconciliations are now stale by design | ``const liveSource = ... CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE ${liveBalance} END`` | Only the repository's own reads go through the view. Any code that reads the `reconciliations` table directly (reports, exports, SQL elsewhere) would see stale actual, difference and status. The diff does not show whether such readers exist. |
| nit | The 'frees the amount' test asserts almost nothing | ``await ctx.app.inject({ method: 'POST', url: `/payments/${first.id}/fail`, headers: ctx.headers });` ... `await createPayment(ctx, { ...target, amountCents: 500` | The fail and delete responses are not checked, and the final balance is not asserted. It passes if the create helper throws on a non-201, but it would not catch a failed `fail` call. |
| nit | The 'to' state of the invalid transition is a verb | ``this.assertNotCompleted(existing, 'updated')` / `'deleted'`` | The `to` detail is not a state name for update and delete. This matches the existing 'refreshed' convention, so it is consistent, but callers get a pseudo-state. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a nonzero difference is a 409 invalid_transition with from and to (`const allowed = {"completed":["matched"]}`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, invalid_transition and details { from: 'open', to: 'completed' })
- met: F1: while not completed, every read (single or list) shows the live ledger balance, difference and open/matched status, for entries created, changed, moved by date or account, deleted or written by a transfer (`const liveBalance = '(SELECT COALESCE(SUM(e.amount_cents), 0) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of)'`; findById, the batch lookup and list all read `FROM ${liveSource}`; test 'follows entries created, moved, changed and deleted until completed' covers each case plus a transfer and a status filter)
- met: F1: a completed reconciliation is frozen, and update, delete and refresh of it are refused as invalid transitions (`CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE ...`; `this.assertNotCompleted(existing, 'updated' | 'deleted' | 'refreshed')`; test 'freezes a completed reconciliation' checks 409 invalid_transition on PATCH, DELETE and refresh)
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed' (200, 200, 204))
- met: F2: settled and pending payments together never exceed the invoice total; an excess is refused with amount_exceeds_balance carrying remainingCents (total less settled less pending) and amountCents (`const remaining = invoice.totalCents - payments.sumForInvoice(invoice.id, 'settled') - payments.sumForInvoice(invoice.id, 'pending'); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents)`, now inside the transaction; test 'counts pending payments against the invoice total' asserts details { remainingCents: 2000, amountCents: 2500 })
- met: F2: the invoice balance reports paidCents (settled), pendingCents and outstandingCents (total less both) alongside the existing fields (`pendingCents,\n outstandingCents: invoice.totalCents - paidCents - pendingCents`; invoices.test.ts and invoice-lifecycle.test.ts assert the new shape)
- met: F2: a payment that fails or is deleted frees its amount (the sums are taken by status, so failed payments are not counted and deleted rows are gone; test 'frees the amount of a failed or deleted payment' (it only asserts that the later creates succeed))
- met: F2: a settled payment cannot be deleted; refused as an invalid transition from settled (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`; test asserts 409 and details { from: 'settled', to: 'deleted' })
- met: F3: deleting a transfer removes its two entries in the same operation; balances and counts return to what they were; the delete is still audited (inside the same `transaction(...)`: `for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId); }`; test 'removes both entries when a transfer is deleted' checks balances and entryCount, 404 on both entries, and audit actions ['transfer.created','transfer.deleted'])
- met: F3: deleting an account that other rows point at is refused with has_dependents and one count per kind under entries, statements, payments, transfers, recurringRules, reconciliations; only nonzero keys; a transfer counts for source or destination; an unreferenced account is still deleted (`['transfers', 'transfers', ['from_account_id', 'to_account_id']]` with `if (count > 0) counts[key] = count;`; tests assert { entries: 2, statements: 1, payments: 1, transfers: 2, recurringRules: 1, reconciliations: 1 } and { statements: 1 }. The existing delete test covers the unreferenced case)
- met: F4: an attachment or note whose target is missing from the table of its entity type is a 400 validation error naming entityId, for every entity type accepted; an existing target is accepted; a batch with one dangling target writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])` with a Record<entityType, repo> typed per type (attachments: entry, invoice, counterparty, payment; notes: account, entry, invoice, counterparty); tests loop over all types, check cross-type ids, and check 'writes nothing when one target of a batch is missing')
- met: Existing tests updated only where they assert old behaviour; docs kept in step; tests added for all four findings (README, ARCHITECTURE and ERROR_CODES updated; new tests in accounts, attachments, notes, payments, reconciliations and transfers. Many existing payment tests gained `amountCents: 1000` and many attachment and note tests gained real targets, which are fixture changes forced by the new rules)

Questions a reviewer would ask:

- Can a pending payment's amountCents or invoiceId be changed through PATCH /payments/:id? The diff only guards create. If update is allowed, it could push settled plus pending above the total.
- Does anything read the reconciliations table directly (reports, CLI, webhooks) and so see the stale stored actual, difference and status of non-completed rows?
- Is the reconciliation list expected to stay fast with many entries per account, given the correlated subquery? Is there an index on entries(account_id, occurred_at)?
- Does the batch create path call create inside one transaction, so that the new pre-check throw rolls back the whole batch? The test shows it does, but the diff does not show the mechanism.

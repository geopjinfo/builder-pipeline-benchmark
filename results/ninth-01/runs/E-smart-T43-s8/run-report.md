# Run E-smart-T43-s8

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 8 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 441/441 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 19 | record.json turns |
| Wall time (agent) | 11.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 34 / 7328 / 812088 / 57745 | record.json tokens |
| Cost | $1.14 | record.json costUsd (harness transcript) |
| Diff | +434 −46 in 31 files | record.json diff |
| Scope | superset; extra files: logs/tasks/45abc9c2-9368-4542-9f53-3c82cf8ba383.md, src/modules/invoices/repository.ts, src/modules/payments/openapi.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts; forbidden touched: none; patch size ratio 2.44 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 48 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.14 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.31 · module-builder 0.64 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings with a live derived view for open reconciliations, a pending-aware cap on payments, cascaded transfer deletes with per-kind account dependent counts, and entity existence checks. It adds focused tests for each and updates the existing tests and docs. The remaining risks are minor: the payment-update path is not shown to enforce the cap, transfer-delete entries bypass entry audit and events, and the live view may be costly on large lists.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Payment update path not shown to enforce the new invoice cap | `unanchored (only `create` is changed: `const outstanding = invoice.totalCents - ... - this.deps.repos.invoices.pendingCents(invoice.id);`)` | The cap is enforced only in create. If PATCH on a pending payment can change amountCents or invoiceId, the settled-plus-pending total can still exceed the invoice total. The diff neither changes nor tests update. It may already be non-updatable, which I cannot tell from this change. |
| P2 | Transfer delete removes entries through the repository, bypassing entry audit and events | ``this.deps.repos.entries.delete(entryId);`` | The two entries vanish without an `entry.deleted` audit record or event. Consumers of the outbox, and the audit trail, only see `transfer.deleted`. This may be acceptable given 'audited as today', but it is a visible side effect. Attachments or notes pointing at those entries are left dangling, which is the kind of inconsistency Finding 4 targets. |
| P2 | Live view evaluates a correlated SUM for every reconciliation before filtering and paging | ``FROM (SELECT r.*, CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE ...` and `SELECT COUNT(*)` | Status filters and counts now depend on a derived column, so the planner may compute the sum for every non-completed row on each list and count call. It is fine at small scale. It relies on an index on entries(account_id, occurred_at), which this change does not add or check. |
| nit | Task prompt log committed to the repository | `logs/tasks/45abc9c2-9368-4542-9f53-3c82cf8ba383.md (new file, the task text)` | The file is not part of the behaviour change and adds noise to the diff. |
| nit | Stored actual and difference for non-completed rows go stale and are ignored | ``live_actual AS actual_cents` in `liveSource`` | Only the view is correct. The stored columns of open rows no longer mean anything until completion. A short comment, or a note on refresh, would stop later code reading the raw table. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; an open one is refused 409 invalid_transition with from/to in details (`const allowed = {"completed":["matched"]}`; test 'refuses to complete an open reconciliation with the from and to states' asserts details `{ from: 'open', to: 'completed' }`)
- met: F1: until completed, reads (single and list) derive actual, difference and status live from entries of the account dated on or before as_of (`liveSource` view: `COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0)`; used in findById, findMany and list; test 'shows the live numbers when entries are created, changed, moved, deleted or transferred')
- met: F1: a completed reconciliation is frozen; update, delete and refresh are refused as invalid transition (`assertNotCompleted(existing, 'updated'|'deleted'|'refreshed')`; setStatus now persists `actual_cents = ?, difference_cents = ?` so the live numbers are stored at completion; test 'freezes a completed reconciliation and refuses update, delete and refresh')
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed')
- met: F2: settled plus pending never exceed the invoice total; refusal uses the amount-exceeds code with remainingCents and amountCents (`const outstanding = invoice.totalCents - paidCents(...) - pendingCents(...)` inside the transaction, then `throw new AmountExceedsBalanceError(outstanding, input.amountCents)`; test asserts details `{ remainingCents: 400, amountCents: 500 }`)
- met: F2: the balance reports paidCents, pendingCents and outstandingCents (total less both) (`outstandingCents: invoice.totalCents - paidCents - pendingCents`, and `pendingCents` added to InvoiceBalance)
- met: F2: a failed or deleted payment frees its amount (pendingCents sums only `status = 'pending'`; test 'frees the amount when a payment fails or is deleted')
- met: F2: a settled payment cannot be deleted (409 invalid_transition from settled) (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`)
- met: F3: deleting a transfer removes both of its entries in the same transaction and is audited as before (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId);` inside the same `transaction`, before the `transfer.deleted` audit record; test checks balances, entry counts, 404 on the entries, and the audit row)
- met: F3: deleting an account that is referenced is refused with has_dependents and per-kind counts, with transfers counted from either side (`['transfers', '... WHERE from_account_id = ? OR to_account_id = ?']` plus `refs` for statements, payments, recurringRules and reconciliations; only non-zero counts are added; test asserts the full details object)
- met: F4: attachments and notes with a non-existent entityId are refused with a 400 naming entityId, for every accepted entity type; a batch with a dangling target writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])` with finders for entry, invoice, payment and counterparty (attachments) and account, entry, invoice and counterparty (notes); tests loop over all types and cover the batch)
- met: Existing tests updated only where they assert the old behaviour; documentation kept in step; tests added for the four findings (Four new ledger-audit-*.test.ts files; README and openapi updated for F1-F3. Many helper and test edits only create a real target or enough invoice total.)

Questions a reviewer would ask:

- Can a pending payment's amountCents or invoiceId be changed through PATCH? If so, where is the invoice cap enforced for that path?
- Is `entries.occurred_at` always a bare date? The live comparison `e.occurred_at <= r.as_of` would drop entries with a time component on the as_of day. Does it match the earlier `actualBalance` behaviour?
- Is it intentional that deleting a transfer's entries emits no entry.deleted audit or event?
- Should the 400 responses for dangling entityId and the new README behaviour for attachments and notes be documented in openapi, as was done for the reconciliation and payment 409s?

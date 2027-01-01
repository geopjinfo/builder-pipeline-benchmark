# Run E-T43-s1

Arm E (builder-pipeline) · task T43 (integrity-audit) · seed 1 · manifest 0b36449c0faae4f5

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
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 14 | record.json turns |
| Wall time (agent) | 8.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 22 / 7410 / 604064 / 72912 | record.json tokens |
| Cost | $1.07 | record.json costUsd (harness transcript) |
| Diff | +375 −57 in 30 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/modules/accounts/openapi.ts, src/modules/payments/openapi.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts, src/modules/transfers/openapi.ts; forbidden touched: none; patch size ratio 2.19 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 15 tests); test/modules/invoices.test.ts (14 to 15 tests); test/modules/notes.test.ts (12 to 14 tests); test/modules/payments.test.ts (16 to 18 tests); test/modules/reconciliations.test.ts (12 to 15 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 49 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.07 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.30 · module-builder 0.55 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/ledger-audit.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with a live derived view for open reconciliations, a transactional pending-plus-settled cap, cascading transfer entry deletion with a six-way dependents count, and existence checks for attachment and note targets, and the tests cover each. Remaining concerns are minor: the settled sum is read from two different sources, the OpenAPI invoice-balance schema may lack `pendingCents`, entry audit and events are skipped on transfer delete, and payment updates are unchecked against the cap.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Payment cap and invoice balance read the settled sum from different places | `create: `this.deps.repos.payments.sumForInvoice(invoice.id, 'settled')`; balance: `const paidCents = this.deps.repos.invoices.paidCents(id);` next to `const pen` | The enforcement and the reporting use two different definitions of 'settled'. If `invoices.paidCents` is computed differently (for example from entries), `outstandingCents` and the `remainingCents` in the refusal can disagree. Use one source for both. |
| P2 | Reconciliation list and count compute a correlated SUM for every row, even when filtering | ``COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0)` inside `derived`, used by `SELECT COUN` | Filtering by the derived status forces the sum to be evaluated for every reconciliation on both the count and the page query. That is acceptable for correctness but scales with reconciliations times entries. The comment also says the predicate is the same as `actualBalance`, but it is duplicated SQL that can drift. |
| P2 | Transfer delete removes entries through the repository, bypassing entry-level audit and events | ``this.deps.repos.entries.delete(entryId);`` | Only `transfer.deleted` is recorded. If deleting an entry through its own service emits `entry.deleted` audit and events, consumers such as webhooks will never learn the two entries vanished. The task says 'audited as today', so this may be intended, but it should be a stated decision. |
| P2 | OpenAPI and docs not fully in step | **unanchored** | The diff adds `pendingCents` to the `InvoiceBalance` TypeScript interface and the README, but no invoices openapi change is shown, so the published balance schema may lack the new field. Attachments and notes openapi also say nothing about the new 400 on `entityId`; only the README does. |
| nit | Transfer test assertion is circular | ``assert.deepEqual(await balance(id), { ...(await balance(id)), balanceCents: 0, entryCount: 0 });`` | It does work, since it fails if either value is non-zero, but it spreads a second fetch of the same object. Asserting the two fields directly would be clearer. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a non-zero difference is refused as an invalid transition (409, from/to in details) (`-    const allowed = {"completed":["open","matched"]}` -> `+    const allowed = {"completed":["matched"]}`. The status is derived live, so an unmatched reconciliation reads 'open'. Test 'refuses to complete an open reconciliation' asserts 409, invalid_transition, details.from 'open'.)
- met: F1: until completed, every read (single and list) shows live actual, difference and status for all entries dated on or before the reconciliation date, whatever the entry change (create, edit, move date or account, delete, transfer) (findById, findMany and list all read `FROM ${derived}`. The derived actual is `COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0)`. It is computed from the entries table at read time, so every kind of entry write is reflected. Test 'derives actual, difference and status live until completed, then freezes them' covers create, moving the date out and back, the status filter and a delete after completion. Moving an entry to another account and transfer-written entries are not tested directly but follow from the query.)
- met: F1: a completed reconciliation is frozen, and update, delete and refresh of it are refused as an invalid transition; a non-completed one can still be updated, refreshed and deleted (`+    if (existing.status === 'completed') { throw new InvalidTransitionError('Reconciliation', existing.status, 'updated'); }` and the same for 'deleted'. The completion UPDATE now stores `actual_cents = ?, difference_cents = ?`. Derived SQL: `CASE WHEN r.status = 'completed' THEN r.actual_cents`. Test 'refuses to update, refresh or delete a completed reconciliation' asserts 409 for all three. No refresh-specific guard appears in the diff.)
- met: F2: settled plus pending payments never exceed the invoice total; a refused payment carries remainingCents (total - settled - pending) and the amount asked for (`const remaining = invoice.totalCents - sumForInvoice(invoice.id,'settled') - sumForInvoice(invoice.id,'pending'); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents);` inside the transaction, so single, batch and idempotent creates are covered. Test 'caps the sum of pending and settled payments...' asserts 422 and details.remainingCents 2000, and the batch writes nothing.)
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents (total - paid - pending) next to the existing fields (`+  pendingCents: number;` and `outstandingCents: invoice.totalCents - paidCents - pendingCents`. Test 'counts pending payments in the balance' asserts paid 1000, pending 1500, outstanding 2500.)
- met: F2: a failed or deleted payment frees its amount; a settled payment cannot be deleted (invalid transition from settled) (Only the 'pending' and 'settled' sums are counted. `+    if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`. Tests assert the amount is freed after /fail, and 409 with details.from 'settled' on deleting a settled payment.)
- met: F3: deleting a transfer removes its two entries in the same operation, restoring balances and entry counts; the delete is audited as today (Inside the existing transaction: `this.deps.repos.transfers.delete(id); for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId); }`. The `transfer.deleted` audit and event are unchanged. Test 'deletes the debit and credit entries with the transfer and restores the balances' checks balance 0, entryCount 0 and 404 on both entries.)
- met: F3: deleting an account that other rows reference is refused with the dependents code and per-kind counts under entries, statements, payments, transfers, recurringRules, reconciliations (zero counts omitted; a transfer counts for source or destination) (`dependents()` now queries six sources; transfers use `WHERE from_account_id = ? OR to_account_id = ?` with `[id, id]`; `if (count > 0) counts[key] = count;`. Test 'counts every kind of dependent...' asserts exact details objects, including the destination-side transfer, and that a free account returns 204.)
- met: F4: attachments and notes whose target does not exist in the table of their own entity type are rejected with 400 naming entityId, for every accepted type; existing targets are accepted; a batch with one dangling target writes nothing (Per-type lookups: attachments entry/invoice/payment/counterparty, notes account/entry/invoice/counterparty. The check runs inside `transaction(...)` and throws `new ValidationError('Invalid note', [{ path: 'entityId', ... }])`. Tests loop over every type with a missing id, check wrong-table ids, check valid targets are accepted (notes), and check that a batch with one dangling target leaves the total at 0.)
- met: Existing tests kept passing and updated only where they asserted old behaviour; documentation kept in step; tests added for the four findings (Test edits are limited to targets that must now exist (`attachmentInput`, `noteInput`, `createMatchedReconciliation`), invoice totals raised to 10000 so the cap holds, and the balance shape. README, ARCHITECTURE and several openapi summaries are updated. New tests exist for all four findings. Hidden tests 17/17, 0 regressions. One documentation gap is noted in the findings.)

Questions a reviewer would ask:

- [object Object]
- [object Object]
- [object Object]
- [object Object]
- [object Object]

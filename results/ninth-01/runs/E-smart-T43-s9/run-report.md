# Run E-smart-T43-s9

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 9 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 442/442 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 16 | record.json turns |
| Wall time (agent) | 14.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 28 / 6446 / 537173 / 38788 | record.json tokens |
| Cost | $1.02 | record.json costUsd (harness transcript) |
| Diff | +440 −34 in 27 files | record.json diff |
| Scope | superset; extra files: logs/tasks/6396b7e0-6104-49d6-bd9f-0cb2d8d06aaf.md, src/modules/invoices/repository.ts, src/modules/reconciliations/repository.ts; forbidden touched: none; patch size ratio 2.41 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 53 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.02 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.21 · module-builder 0.64 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/ledger-integrity.md | grader.json scope.artefactFiles |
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

Summary: All four findings are closed with focused changes: live and frozen reconciliation reads, a pending-aware payment cap, cascading transfer delete with per-kind account dependents, and target-existence checks, each with new tests. Remaining concerns are the string date comparison in the live balance, an unseen refresh guard, and whether payment updates can bypass the cap.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Live actual balance compares occurred_at to as_of as raw strings | ``WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of`` | If entries can carry a time part, such as '2024-06-15T10:00:00Z', they sort after the date-only '2024-06-15' and drop out of a reconciliation dated that day. Every test uses date-only values, so this is not exercised. It needs checking against how the entry column is stored and how the old refresh computed it. |
| P2 | Payment cap is enforced only on create | ``const outstanding = invoice.totalCents - this.deps.repos.invoices.paidCents(invoice.id) - this.deps.repos.invoices.pendingCents(invoice.id);`` | The diff changes nothing in payment update or reopen paths. If a pending payment's amountCents or invoiceId can be patched, or a failed payment can return to pending, the total can still be exceeded. |
| nit | Task prompt file committed under logs/ | `logs/tasks/6396b7e0-6104-49d6-bd9f-0cb2d8d06aaf.md (new file)` | This is a copy of the request, not part of the service. It adds repository noise. |
| nit | Shared fixture changed globally | ``-    totalCents: 2500,` / `+    totalCents: 10000,`` | Changing sampleInvoice affects every test that uses it. The change is needed so the default payment fits under the new cap, but it is broader than the findings. |
| nit | Stray blank lines and duplicated lookup tables | ``+
+  private assertTargetExists(` (two blank lines before it, in both attachments and notes services)` | Style only. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a non-zero difference is 409 invalid_transition with from/to (`const allowed = {"completed":["matched"]}` replaces `["open","matched"]`; test 'refuses to complete a reconciliation whose difference is not zero' asserts details `{ from: 'open', to: 'completed' }`)
- met: F1: until completed, every read (single and list) shows live actual, difference and status for entries of the account dated <= as_of, whatever changed them (findById, findByIds and list now select `FROM ${liveTable}`; liveSource sums `entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of`; tests 'shows the live ledger on every read until completed' (move, amount change, delete) and 'follows a transfer written to the account')
- met: F1: a completed reconciliation is frozen and refuses update, delete and refresh as invalid transition (`CASE WHEN status = 'completed' THEN actual_cents`; `this.assertNotCompleted(existing, 'updated')` and `'deleted'`; the integrity test loops PATCH, DELETE and refresh and expects 409 with from 'completed'. The refresh guard itself is not in this diff.)
- met: F1: a non-completed reconciliation can still be updated, refreshed and deleted (Test ends with PATCH 200, refresh 200 and DELETE 204 on an open reconciliation)
- met: F2: settled plus pending never exceed the invoice total; refusal is amount_exceeds_balance with remainingCents and amountCents (`const outstanding = invoice.totalCents - paidCents(...) - pendingCents(...)` then `AmountExceedsBalanceError(outstanding, input.amountCents)`; test asserts details `{ remainingCents: 4000, amountCents: 5000 }`)
- met: F2: balance reports paidCents, pendingCents, outstandingCents = total - both, alongside existing fields (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; invoices.test.ts deepEqual includes `pendingCents: 0`)
- met: F2: a failed or deleted payment frees its amount (pendingCents sums only `status = 'pending'`; test 'frees the amount of a failed or deleted payment')
- met: F2: deleting a settled payment is refused as invalid transition from settled (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`; test asserts 409, invalid_transition, details.from 'settled')
- met: F3: deleting a transfer removes its two entries in the same transaction; balances and counts return to before; delete still audited (Inside the transaction: `this.deps.repos.entries.delete(entryId)` for debitEntryId and creditEntryId, then `audit.record(... 'transfer.deleted' ...)`; test checks balances, entryCount, 404 on both entries, and the audit action)
- met: F3: deleting an account with dependents is refused with has_dependents and per-kind counts under the named keys, non-zero only, transfers counted from either side (dependents() `kinds` list with `'from_account_id = ? OR to_account_id = ?', [id, id]`; test expects `{ entries: 3, statements: 1, payments: 1, transfers: 2, recurringRules: 1, reconciliations: 1 }` and `{ reconciliations: 1 }`)
- met: F3: an account nothing points at is still deleted (Test: `DELETE /accounts/${source.id}` returns 204)
- met: F4: attachment or note with a non-existent target is 400 with details naming entityId, for every accepted entity type (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])`; lookup maps cover entry/invoice/payment/counterparty for attachments and account/entry/invoice/counterparty for notes; test loops every type)
- met: F4: an existing target is accepted; a batch with one dangling target writes nothing (Test creates a real target of each type and expects 201; 'writes nothing from a batch with one dangling target' asserts 400 and a count of 0. createMany wraps the loop in `transaction(...)`.)
- met: Existing tests updated only where they asserted the old behaviour; documentation kept in step; tests added (README balance row, integrity paragraph and refresh note; four new test/integrity files; changed tests are the invoice balance shape, over-pending 422, completing a reconciliation that needs a matching entry, and dangling targets in the attachments/notes fixtures)

Questions a reviewer would ask:

- Where is the completed-reconciliation refusal for refresh implemented? The diff shows guards in update, delete and transition only, yet the test expects 409 on refresh.
- Can entries.occurred_at hold a time component? If so, is the `<= r.as_of` string comparison what the old refresh used?
- Can a pending payment's amount or invoice be changed by PATCH, or a failed payment reopened? If so, what keeps the total under the invoice cap?
- Do any reports or other modules read the reconciliations table directly instead of through the live view?
- Deleting a transfer now deletes entries through the repository without entry.deleted events. Is that intended given the 'audited as today' wording?

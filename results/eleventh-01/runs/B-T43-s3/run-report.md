# Run B-T43-s3

Arm B (plain) · task T43 (integrity-audit) · seed 3 · manifest db8ea492df448594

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
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 34 | record.json turns |
| Wall time (agent) | 8.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 64 / 23175 / 2220561 / 95994 | record.json tokens |
| Cost | $0.84 | record.json costUsd (harness transcript) |
| Diff | +366 −58 in 29 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/modules/accounts/openapi.ts, src/modules/invoices/repository.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.15 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 3; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 33 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.84 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.69 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close four ledger audit findings: reconciliation, pending payments, deletes, dangling targets | record.json agentCommits |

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

Summary: The change meets all four findings: the live reconciliation view with completed rows frozen, pending payments counted with the new balance shape, transfer-delete cascade and account dependents counts, and dangling-target validation. Tests and docs are updated, though the live balance duplicates the existing balance logic and the transfer delete bypasses the entry service. The remaining risks are the unseen OpenAPI schema updates, the payment-update path, and other readers of the reconciliations table, each of which is a question for the author.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Two definitions of the ledger balance for a reconciliation | ``COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0)` alongside `const actual = this.deps.re` | The live read now has its own inline balance SQL while refresh and setActual still use `actualBalance`. If `actualBalance` treats the date boundary differently (for example timestamps on the as_of day), reads and refresh will disagree. The live view should reuse one definition. The tests only use date-only values. |
| P2 | Transfer delete removes entries through the raw repository | ``this.deps.repos.entries.delete(entryId);`` | This skips whatever the entry service does on delete: an `entry.deleted` event and audit row, and cleanup of tag links, attachments and notes that point at the entry. Those could be left dangling or hit a foreign key. The task says the delete is audited 'as today', so skipping them may be intended, but it should be stated and tested. |
| P2 | Live view recomputes a correlated subquery several times per row over the whole table | ``CASE WHEN status = 'completed' THEN difference_cents ELSE expected_cents - ${liveActual} END AS difference_cents, ... WHEN expected_cents = ${liveActual} THEN ` | `liveActual` is expanded about four times per row, and both COUNT and the page query go through the view. This is fine at test sizes but scales with reconciliation and entry counts. Other code that reads the `reconciliations` table directly (reports, exports) will now see stale stored status and numbers. |
| P2 | Fragile parameter selection in dependents() | ``sql.includes('OR') ? [id, id] : [id]`` | The parameter count is inferred by searching the SQL text for 'OR'. Putting the parameter array in the `sources` tuple would be explicit and would not break if a query is edited. |
| P2 | Invoice balance OpenAPI schema not shown as updated | **unanchored** | The response gained `pendingCents`, and payment delete and attachment/note create gained new error responses, but there is no diff to `src/modules/invoices/openapi.ts` or the payments, notes or attachments openapi files. Documentation was to be kept in step, and an OpenAPI conformance test may exist. |
| nit | Existence check runs outside the transaction | ``this.assertEntityExists(input);
    return transaction(this.deps.db, () => {`` | The check and the insert are not atomic. In practice SQLite serialises writes, so this is minor, but it differs from the convention that a check deciding whether a write may happen runs inside the transaction. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a non-zero difference is a 409 invalid_transition with from and to in the details (`const allowed = {"completed":["matched"]}`; test 'refuses to complete one whose difference is not zero' asserts 409, `invalid_transition` and details `{ from: 'open', to: 'completed' }`)
- met: F1: while not completed, every read (single and list) shows the ledger as it is now: actual, difference and status follow entries created, changed, moved, deleted or written by a transfer (`findById`, `findByIds` and `list` now select from `liveSource`, which recomputes `actual_cents`, `difference_cents` and `status` from `entries` when `status != 'completed'`; test 'moves with entries created, changed, moved, deleted and written by transfers')
- met: F1: a completed reconciliation is frozen; update, delete and refresh are refused as invalid transitions (`this.assertNotCompleted(existing, 'updated' | 'deleted' | 'refreshed')`; setStatus now persists `actual_cents` and `difference_cents` at completion; test 'freezes a completed reconciliation')
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes one that is not completed')
- met: F2: settled plus pending payments never exceed the invoice total; refusal uses amount_exceeds_balance with remainingCents and amountCents (`const outstanding = invoice.totalCents - paidCents(...) - pendingCents(...)` then `AmountExceedsBalanceError(outstanding, input.amountCents)`; test asserts details `{ remainingCents: 400, amountCents: 500 }`)
- met: F2: the invoice balance reports paidCents, pendingCents and outstandingCents (total less both) (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; invoices.test.ts deepEqual includes `pendingCents: 0`)
- met: F2: a failed or deleted payment frees its amount (pendingCents sums only `status = 'pending'`; test 'frees the amount when a payment fails or is deleted')
- met: F2: a settled payment cannot be deleted (invalid transition from settled) (`if (existing.status === 'settled') throw new InvalidTransitionError('Payment', existing.status, 'deleted')`; test asserts `details.from === 'settled'`)
- met: F3: deleting a transfer removes its two entries in the same transaction; balances and counts return to before; entries are unreadable; audit kept (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId)` inside `transaction(...)`, before the unchanged `audit.record`; test 'deletes the entries of a deleted transfer')
- met: F3: deleting an account that other rows point at is has_dependents with per-kind counts under the named keys; a transfer counts as source or destination; zero counts omitted (`sources` array covers entries, statements, payments, transfers (`from_account_id = ? OR to_account_id = ?`), recurringRules and reconciliations; `if (count > 0) counts[key] = count`; test expects `{ entries: 3, statements: 1, payments: 1, transfers: 2, recurringRules: 1, reconciliations: 1 }`)
- met: F3: an account nothing points at is still deleted (test 'omits zero counts and still deletes an unreferenced account' expects 204)
- met: F4: an attachment or note whose target does not exist is a 400 naming entityId, for every entity type each accepts; existing targets accepted (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])` with targets entry, invoice, payment and counterparty; the note version covers account, entry, invoice and counterparty; tests loop over every type)
- met: F4: a batch with one dangling target writes nothing (test 'writes nothing from a batch with one dangling target' checks the 400 and total 0 for attachments and notes; the batch path itself is not in the diff)
- met: Existing tests updated only where they asserted the old behaviour; docs in step; new tests added (README, ARCHITECTURE, CONVENTIONS, ERROR_CODES and the accounts and reconciliations openapi text are updated; new file test/modules/audit-findings.test.ts. The invoice balance OpenAPI schema is not visibly updated.)

Questions a reviewer would ask:

- Is the outstanding check in PaymentService.create inside the BEGIN IMMEDIATE transaction as CONVENTIONS requires, so two parallel pending payments cannot both pass? Only the arithmetic changed in the diff.
- Can a pending payment's amountCents or invoiceId be changed through update? If so, can it push settled plus pending above the invoice total?
- Does `actualBalance` use the same boundary (`occurred_at <= as_of`) as the new live SQL when occurred_at carries a time?
- Do entry deletes elsewhere clean up tags, attachments, notes or events, and should deleting a transfer's entries do the same?
- Does anything else (reports, CSV, webhook payloads) read reconciliation status straight from the table rather than through the repository?

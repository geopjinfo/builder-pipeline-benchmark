# Run B-T43-s1

Arm B (plain) · task T43 (integrity-audit) · seed 1 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 446/446 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 33 | record.json turns |
| Wall time (agent) | 10.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 64 / 24167 / 2158622 / 91297 | record.json tokens |
| Cost | $0.82 | record.json costUsd (harness transcript) |
| Diff | +400 −63 in 29 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/modules/invoices/repository.ts, src/modules/payments/openapi.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts, src/modules/target-exists.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.35 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 32 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.82 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.67 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close ledger audit findings: live reconciliations, pending payments, cascading deletes, target checks | record.json agentCommits |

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

Summary: The change closes all four findings with correct, well-tested behaviour: a live SQL view that is frozen on completion, a settled-plus-pending payment cap, a transfer delete that also removes its entries with itemised account dependents, and entityId existence checks for attachments and notes. The remaining concerns are minor: the per-row ledger sum on every reconciliation read, stored reconciliation columns that can go stale, the unverified payment update and batch paths, and a possibly missing OpenAPI update for pendingCents.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Transfer delete removes entries through the raw repository, so no per-entry audit or event, and no overdraft check | ``this.deps.repos.entries.delete(entryId);`` | The task says the delete is 'audited as today', so skipping entry audit may be intended. Removing the credit entry can still push a strict destination account negative without the insufficient_funds check an ordinary entry delete might apply, and no entry.deleted event goes to webhook consumers. A reviewer should confirm this is deliberate. |
| P2 | Live reconciliation view runs a correlated SUM for every row on every read, list and count | ``FROM (SELECT r.*, CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE (${ledgerSum}) END AS live_actual FROM reconciliations r))`` | Filters, ORDER BY and LIMIT are applied to the outer query, so the ledger sum is computed for every non-completed reconciliation before the page is cut. That is fine at small scale. Without an index on entries(account_id, occurred_at) the cost grows with reconciliations times entries. |
| P2 | Stored status and difference of a non-completed reconciliation can go stale | ``CASE WHEN status = 'completed' THEN 'completed' WHEN expected_cents = live_actual THEN 'matched' ELSE 'open' END AS status`` | Correctness is achieved by overriding the values in SQL on read, not by maintaining them. Any code that reads the `reconciliations` table directly (jobs, exports, other modules, `refresh`'s own stored write) sees values that disagree with the API. The behaviour is acceptable for the stated reads, but the stale stored columns are a trap for later changes. |
| P2 | Unmapped entity types yield a misleading 'does not exist' error, and the existence check sits outside the transaction | ``if (table === undefined \|\| !repos[table].exists(entityId)) { throw new ValidationError(`Invalid ${label}`, [{ path: 'entityId', message: `${entityType} does ` | If the schema enum accepts a type missing from `targetTables`, every create of that type is rejected with a message that blames the id. The check also runs before `transaction(...)`. That is safe for a single synchronous writer but weaker than checking inside the transaction. |
| P2 | Invoice balance OpenAPI schema not shown updated for pendingCents | **unanchored** | The README and the handler were updated, but no invoices/openapi.ts change appears in the diff. If that file declares the balance response properties, the published contract omits the new field. |
| nit | Tautological and awkward test code | ``assert.deepEqual(await balance(from.id), { ...(await balance(from.id)), balanceCents: 5000, entryCount: 1 });` and `const { invoice } = { invoice: await create` | The deepEqual spreads a second call of the same function into the expected value, so it only checks the two overridden keys. Use direct field assertions. The destructuring of a one-key object literal is pointless. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a non-zero difference is a 409 invalid_transition with from/to in the details (`const allowed = {"completed":["matched"]}`; test 'refuses to complete one whose difference is not zero' asserts 409, invalid_transition and details {from:'open', to:'completed'})
- met: F1: while not completed, every read (single or list) shows the live actual balance, difference and open/matched status for entries dated on or before as_of, however they were created, changed, moved, deleted or written by a transfer (`findById`, `findByIds` and `list` all read `FROM ${liveReconciliations}`, which computes `live_actual` from `entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of`; tests 'follows entries created, changed, moved and deleted…', 'shows the live status in lists and filters', 'follows entries written by a transfer')
- met: F1: a completed reconciliation is frozen, and update, delete and refresh of it are refused as invalid transitions (`CASE WHEN r.status = 'completed' THEN r.actual_cents`; `this.assertNotCompleted(existing, 'updated'|'deleted'|'refreshed')`; `UPDATE reconciliations SET status = ?, actual_cents = ?, difference_cents = ?` persists the numbers at completion; test 'freezes a completed reconciliation…')
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes one that is not completed' (200, 200, 204))
- met: F2: settled plus pending payments never exceed the invoice total; refusal uses amount_exceeds_balance with remainingCents and amountCents (`const outstanding = invoice.totalCents - paidCents(invoice.id) - pendingCents(invoice.id)`; `throw new AmountExceedsBalanceError(outstanding, input.amountCents)`; test asserts details {remainingCents: 400, amountCents: 500}. Update and batch paths are not visible in the diff (see questions).)
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents (total less both) alongside existing fields (`outstandingCents: invoice.totalCents - paidCents - pendingCents` with `pendingCents` added to InvoiceBalance; invoices.test.ts deepEqual updated)
- met: F2: a failed or deleted payment frees its amount (only `status = 'pending'` and `'settled'` are summed; test 'frees the amount when a payment fails or is deleted' ends at outstanding 1000)
- met: F2: a settled payment cannot be deleted; refused as an invalid transition from settled (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`; test asserts 409 and details.from 'settled')
- met: F3: deleting a transfer deletes its two entries in the same operation; balances and entry counts return to their prior values; the delete is audited as today (inside `transaction(...)`: `this.deps.repos.transfers.delete(id); for (const entryId of [existing.debitEntryId, existing.creditEntryId]) … this.deps.repos.entries.delete(entryId)`; the transfer.deleted audit record is kept; test 'removes both entries of a deleted transfer')
- met: F3: deleting an account that other rows point at is refused with has_dependents and per-kind counts under the named keys, omitting zero counts, with transfers counted from either side; an unreferenced account is still deleted (`['transfers', '… WHERE from_account_id = ? OR to_account_id = ?', [id, id]]`; `if (count > 0) counts[key] = count`; tests assert {entries:3, statements:1, payments:1, transfers:2, recurringRules:1, reconciliations:1} and {statements:1})
- met: F4: an attachment or note whose target does not exist in its entity type's table is a 400 validation error naming entityId; an existing target is accepted; a batch with one dangling target writes nothing (`assertTargetExists(this.deps.repos, 'attachment'|'note', input.entityType, input.entityId)` throws `ValidationError(..., [{ path: 'entityId', … }])`; tests cover every type for both resources, the cross-table id and the batch)
- met: Existing tests kept passing, with only the tests that asserted the old behaviour updated (Hidden tests 17/17, 0 regressions. Changed tests are fixtures: createTarget, invoice totals raised to 10000, the complete-transition tests given a matching entry, and the old overpay test rewritten.)
- met: Documentation kept in step with the behaviour (README, ARCHITECTURE.md, ERROR_CODES.md, and the reconciliations and payments openapi summaries are updated. The invoice balance openapi schema is not visible in the diff (see findings).)
- met: Tests added for the four findings (test/modules/ledger-integrity.test.ts, 243 lines, with a describe block per finding)

Questions a reviewer would ask:

- Can PATCH /payments/:id change amountCents or invoiceId on a pending payment? If so, does it re-run the settled-plus-pending cap, since the diff only guards create?
- Does POST /payments/batch count earlier rows of the same batch against the invoice cap, so two rows that each fit but together exceed the total are refused?
- Are entries.occurred_at and reconciliations.as_of in the same format (date only)? If an entry carries a time component, the string comparison `e.occurred_at <= r.as_of` would exclude entries on the as-of day. Does it match what `actualBalance` did before?
- Does the attachment/note entityType schema enum contain only the five types in `targetTables`? What happens to any other type?
- Is skipping per-entry audit and events when a transfer is deleted intended, and should an overdraft check apply on the destination account?
- Is there an index supporting the per-row ledger sum on entries(account_id, occurred_at)?

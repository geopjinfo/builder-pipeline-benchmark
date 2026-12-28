# Run E-smart-T43-s7

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 7 · manifest 25212c4fc0d984b3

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
| Turns | 17 | record.json turns |
| Wall time (agent) | 10.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 30 / 7106 / 563536 / 41529 | record.json tokens |
| Cost | $0.99 | record.json costUsd (harness transcript) |
| Diff | +393 −45 in 25 files | record.json diff |
| Scope | superset; extra files: logs/tasks/43fee300-163a-48d9-a191-985ff936ff53.md, src/modules/reconciliations/repository.ts; forbidden touched: none; patch size ratio 2.22 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 49 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.99 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.22 · module-builder 0.65 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings with sound implementations: a live SQL view for non-completed reconciliations with freezing on completion, a pending-aware payment cap, transfer and account delete handling, and target-existence checks. The tests cover the new behaviour, with minor gaps in entity-type coverage. The main risks are duplicated balance logic between reads and refresh, and unverified direct readers of the now-stale stored columns.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Two independent definitions of a reconciliation's actual balance | `const liveActual = 'COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0)'; vs refresh: `const` | Reads use the new SQL expression while refresh still uses actualBalance(). If the two differ (for example date versus timestamp comparison on occurred_at, or a currency or status filter), a refresh could store a number the next read disagrees with. Completion freezes the live number, so any divergence would be frozen into the record. It would be safer to have one source. |
| P2 | Test for finding 4 does not cover every entity type the two modules accept | `const attachmentTypes = ['entry', 'invoice', 'payment', 'counterparty'];
    const noteTypes = ['account', 'entry', 'invoice', 'counterparty'];` | The task says 'for every entity type the two accept'. The loop omits account for attachments and payment for notes, and no test checks that an existing target of each type is accepted. The service map also hard-codes five types and refuses anything else, so any other accepted type would be rejected even when its row exists, with nothing in the tests to catch it. |
| nit | assertTargetExists is duplicated in the attachment and note services | `const targets: Record<string, { exists(id: string): boolean }> = { account: this.deps.repos.accounts, entry: this.deps.repos.entries, invoice: ..., payment: ...` | The same map and check are copied into two services and can drift apart. A shared helper would keep them in step. |
| nit | Task prompt copied into the repository | `logs/tasks/43fee300-163a-48d9-a191-985ff936ff53.md (new file)` | It is not a design or decision record and adds nothing to the change. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; a non-zero difference is refused as 409 invalid_transition with from and to in the details (service.ts: `if (to === 'completed' && existing.differenceCents !== 0) { throw new InvalidTransitionError('Reconciliation', existing.status, to); }`. The difference comes from the live read. Test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, invalid_transition and details {from:'open', to:'completed'}.)
- met: F1: until completed, every read (single and list) follows the ledger for created, changed, moved, deleted and transfer-written entries (repository.ts: `const liveSource = `(SELECT ${liveColumns} FROM reconciliations r)`` is used by findById, findByIds and list. liveActual is `SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of`. Tests 'follows entries created, moved, changed and deleted while not completed' and 'follows entries written by a transfer'.)
- met: F1: a completed reconciliation is frozen, and update, delete and refresh are refused as invalid transition; a non-completed one can still be updated, refreshed and deleted (`this.assertNotCompleted(existing, 'updated')`, `'deleted'` and `'refreshed'`; setStatus now persists `actual_cents = ?, difference_cents = ?` at completion; the CASE in liveColumns returns stored values when `r.status = 'completed'`. Tests 'freezes a completed reconciliation...' and 'still updates, refreshes and deletes...'.)
- met: F2: settled plus pending payments never exceed the invoice total; a refused payment carries remainingCents and the amount asked for under the catalogue code (payments/service.ts: `const remaining = invoice.totalCents - paidCents(...) - this.deps.repos.payments.sumForInvoice(invoice.id, 'pending'); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents);`. Test asserts 422, amount_exceeds_balance and details {remainingCents:2000, amountCents:2500}.)
- met: F2: balance reports paidCents, pendingCents and outstandingCents (total less both) alongside the existing fields (invoices/service.ts: `outstandingCents: invoice.totalCents - paidCents - pendingCents` with `pendingCents` added to InvoiceBalance. invoices.test.ts and invoice-lifecycle.test.ts updated.)
- met: F2: a failed or deleted payment frees its amount; a settled payment cannot be deleted (invalid transition from settled) (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`. Only 'pending' is summed. Tests 'frees the amount when a payment fails or is deleted' and 'refuses to delete a settled payment...'.)
- met: F3: deleting a transfer removes its two entries in the same transaction; balances and counts return to before; the delete is still audited (transfers/service.ts: inside `transaction(...)`, after `transfers.delete(id)`, `for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... entries.delete(entryId) }`; the audit.record call is untouched. Test 'deletes both entries with the transfer' checks balance 0, entryCount 0 and 404 on both entries.)
- met: F3: deleting an account with referencing rows is refused with has_dependents and per-kind counts under the six named keys, zeros omitted, transfers counted on either side; an unreferenced account is still deleted (accounts/repository.ts `dependents` has six kinds, with `from_account_id = ? OR to_account_id = ?` for transfers and `if (count > 0) counts[key] = count`. Tests assert details {entries:2, statements:1, payments:1, transfers:2, recurringRules:1, reconciliations:1}, {reconciliations:1}, and 204 for a lonely account.)
- met: F4: attachment or note with a nonexistent target is a 400 naming entityId, for every accepted entity type; an existing target is accepted; a batch with one dangling target writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', message: ... }])` in both services. The batch tests assert 400 and totals of 1 afterwards. The per-type test covers only four types for each module, so 'every type' is evidenced only partly.)
- met: Existing tests updated only where they asserted the old behaviour; docs kept in step; tests added (Test fixtures were changed to create real targets, and the invoice-lifecycle and payments tests now respect the pending cap. README rows for DELETE, balance, refresh and attachments are updated. New file test/modules/ledger-audit.test.ts.)

Questions a reviewer would ask:

- Does any other code read the reconciliations table directly (reports, exports, outbox payloads, statement-linked queries)? The stored actual, difference and status columns of a non-completed row are now stale by design, so those readers would show old numbers.
- Can a payment's amount or invoice be changed by PATCH? If so, does that path enforce the settled plus pending cap? Only create was changed.
- Does payments batch create check the cap per row against rows already written in the same batch, or validate all rows against the pre-batch state?
- Are the OpenAPI response schema and the typed client for invoice balance updated with pendingCents? The diff changes only the service and README.
- Does occurred_at <= as_of behave the same for full timestamps as for date-only values, and is it the same rule as actualBalance()?
- Deleting a transfer's entries via repos.entries.delete bypasses the entry service. Are tag links, attachments and notes on those entries cleaned up or left dangling?

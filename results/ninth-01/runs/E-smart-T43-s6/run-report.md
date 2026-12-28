# Run E-smart-T43-s6

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 6 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 438/438 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 18 | record.json turns |
| Wall time (agent) | 14.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 34 / 7187 / 704754 / 48466 | record.json tokens |
| Cost | $1.14 | record.json costUsd (harness transcript) |
| Diff | +391 −43 in 28 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, logs/tasks/081c86b4-bd88-497e-8320-d9d28fe5c02e.md, src/modules/accounts/openapi.ts, src/modules/accounts/service.ts, src/modules/invoices/repository.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.2 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 53 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.14 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.27 · module-builder 0.69 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings with a sound approach: a live-read view for open reconciliations, a pending-aware limit checked inside the transaction, a transactional transfer and account delete, and existence checks on attachment and note targets. Tests cover each finding and pass, though some OpenAPI documentation is not updated and the payment-update path and the entry-event semantics on transfer delete are unverified.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Transfer delete bypasses the entry service | `this.deps.repos.entries.delete(entryId);` | The entries are removed straight through the repository, so no entry.deleted audit row or event is written for them, and any rule the entry service applies on delete is skipped. Consumers of the outbox and audit log will see the balance change with no entry event. This is defensible given the 'audited as today' wording, but it is a silent behaviour choice. |
| P2 | Live reconciliation reads use a correlated sum over entries for every row, including COUNT | `const liveSource = `(SELECT ${liveColumns} FROM reconciliations)`;` | Every list, count and lookup computes the SUM subquery three times per row (actual, difference, status) over the whole reconciliations table before the WHERE and LIMIT are applied. That is correct, but it will scale with table size unless entries is indexed on (account_id, occurred_at). The diff shows no index check or note. |
| P2 | OpenAPI and other docs not fully updated for the new behaviour | **unanchored** | The diff leaves the invoice balance schema in invoices/openapi.ts (no `pendingCents`) and the transfer, payment, attachment, note and reconciliation operation docs (new 409 and 400 responses, entries removed with a transfer) unchanged. The task asks for docs in step. Only README, ERROR_CODES, the accounts tag and the complete summary changed. |
| nit | Dependents check selects params by string-matching the condition | `const params = condition.includes(' OR ') ? [id, id] : [id];` | This is fragile. Carrying the parameter count in the tuple would be clearer. |
| nit | Global fixture default changed and a task prompt file committed | `-    totalCents: 2500,
+    totalCents: 10000,` | Changing the shared sampleInvoice default affects every test that relies on it. Separately, logs/tasks/081c86b4-...md is a copy of the task prompt added to the repo and is not part of the change. |

Acceptance points:

- met: F1: only a matched reconciliation can complete; a non-zero difference is refused as invalid_transition (409) with from/to (`const allowed = {"completed":["matched"]}`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, invalid_transition, from 'open', to 'completed')
- met: F1: a non-completed reconciliation reads live (alone and in a list) for entry create, change, date or account move, delete and transfers (`const liveActual = "CASE WHEN status = 'completed' THEN actual_cents ELSE COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = reconciliations.account_id AND e.occurred_at <= reconciliations.as_of), 0) END"` is used by findById, findByIds and list; test 'follows entry create, update, move date, move account and delete on every read')
- met: F1: a completed reconciliation is frozen; update, delete and refresh are refused as invalid_transition; a non-completed one can still be updated, refreshed and deleted (`throw new InvalidTransitionError('Reconciliation', existing.status, 'updated')` and `'deleted'`; the repository transition now persists `actual_cents = ?, difference_cents = ?` at completion. The refresh guard is not in the diff, but the test 'freezes a completed reconciliation...' asserts 409 for refresh, and the hidden tests passed.)
- met: F2: settled plus pending never exceeds the total; refusal uses amount_exceeds_balance with remainingCents (total - settled - pending) and amountCents (`const remaining = invoice.totalCents - ...paidCents(invoice.id) - ...pendingCents(invoice.id); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents)`, now inside the transaction; test asserts details `{ remainingCents: 2000, amountCents: 2500 }`)
- met: F2: balance reports paidCents, pendingCents and outstandingCents = total - both; a failed or deleted payment frees its amount (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; pendingCents sums only `status = 'pending'`; test checks the balance after `/fail` and after DELETE)
- met: F2: a settled payment cannot be deleted (invalid_transition from settled) (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`)
- met: F3: deleting a transfer removes its two entries in the same operation and is still audited (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId); }` inside the transaction, before the `transfer.deleted` audit call; test checks balances, entry counts, 404 on the entries and the audit row)
- met: F3: deleting a referenced account gives has_dependents with per-kind counts under the named keys, non-zero only, transfers counted for source or destination; an unreferenced account is still deleted (`['transfers', 'transfers', 'from_account_id = ? OR to_account_id = ?']` and the other kinds in the `kinds` list; the check now runs inside the transaction; test asserts `{ entries: 2, statements: 1, payments: 1, transfers: 2, recurringRules: 1, reconciliations: 2 }` and a 204 for a free account)
- met: F4: a dangling entityId on an attachment or note gives 400 with details naming entityId, for every accepted entity type; existing targets are accepted; a batch with a dangling target writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', message: ... }])` with a target map per type (attachments: entry, invoice, payment, counterparty; notes: account, entry, invoice, counterparty); tests loop over all types and check batch totals stay at 1)
- met: Existing tests updated only where they asserted the old behaviour; documentation kept in step; tests added for all four findings (New test/modules/ledger-audit.test.ts covers all four findings. README, ERROR_CODES, the accounts tag and the reconciliation complete summary were updated. Some documentation gaps remain (see the P2 finding).)

Questions a reviewer would ask:

- Can PATCH /payments/:id change amountCents or invoiceId? If so, where is the settled + pending <= total check applied on update? The diff only guards create.
- Are entries.occurred_at values always date-only strings? If an entry can carry a time component, `e.occurred_at <= reconciliations.as_of` excludes entries dated on the as_of day. Does this match the existing refresh logic?
- Does the refresh refusal for completed reconciliations already exist in code not shown here, or is it enforced somewhere else?
- Should deleting a transfer publish entry.deleted events, or is the transfer.deleted event meant to cover them?
- Does the client library's InvoiceBalance type and the OpenAPI invoice balance schema need `pendingCents`?

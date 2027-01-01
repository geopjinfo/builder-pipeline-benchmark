# Run E-T43-s3

Arm E (builder-pipeline) · task T43 (integrity-audit) · seed 3 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 443/443 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 11 | record.json turns |
| Wall time (agent) | 8.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 18 / 6168 / 425638 / 63606 | record.json tokens |
| Cost | $1.22 | record.json costUsd (harness transcript) |
| Diff | +502 −61 in 31 files | record.json diff |
| Scope | superset; extra files: src/modules/accounts/openapi.ts, src/modules/attachments/openapi.ts, src/modules/notes/openapi.ts, src/modules/payments/openapi.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts, src/modules/transfers/openapi.ts; forbidden touched: none; patch size ratio 2.86 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 15 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 14 tests); test/modules/payments.test.ts (16 to 20 tests); test/modules/reconciliations.test.ts (12 to 17 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 52 | record.json toolCalls |
| Track reported | Track: FIX — the four findings come from an audit, so the findings served as the plan. I dispatched no planner. | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.22 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.25 · module-builder 0.80 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/ledger-integrity.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with well-targeted code: a live SQL view for reconciliations with frozen completed rows, a transactional payment cap, atomic transfer deletion, full dependent counts and entity-existence checks, plus tests covering each. Remaining gaps are unverified rather than demonstrated defects: whether payment update can bypass the cap, whether the new balance field reached every schema and client type, and whether the entity-type switches are exhaustive.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Payment update path not visibly guarded against overcommitting the invoice | **unanchored** | The cap is enforced only in create (`if (input.amountCents > remaining)`). The diff does not touch payments `update`. If PATCH /payments/:id can change amountCents or invoiceId on a pending payment, settled plus pending can again exceed the invoice total, which is the invariant Finding 2 states. This cannot be confirmed from the diff, and no test covers it. |
| P2 | Invoice balance response shape documented only in the README | **unanchored** | `InvoiceBalance` gains `pendingCents` and the README row is updated, but the diff does not touch the invoices OpenAPI fragment, the client types or the CLI output. If the balance route or the client declares its own response schema, it now omits a field the service returns. |
| P2 | Transfer delete removes entries through the repository, bypassing entry-level side effects | `this.deps.repos.entries.delete(entryId);` | No entry.deleted event or entry audit row is produced, and anything attached to those entries (notes, attachments) is left pointing at deleted rows, which Finding 4 now treats as invalid. The task says the delete is audited 'as today', so this is defensible, but it is undocumented. |
| nit | Live reconciliation view recomputes a correlated SUM in a subquery over every row | `COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0) AS live_cents` | SQLite may or may not push the outer WHERE or LIMIT into the inner select. List and count queries could therefore scan the ledger per reconciliation. This is fine at small scale. An index on entries(account_id, occurred_at) would help. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; an unmatched one is refused as invalid_transition (409) with from/to in details (`const allowed = {"completed":["matched"]}` in transition(); test 'refuses to complete an unmatched reconciliation' asserts 409, invalid_transition and details { from: 'open', to: 'completed' })
- met: F1: until completed, every read (single, list, getMany, status filter) shows live actual, difference and status for all entry write paths (`liveSource` subquery with `COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0)`, used by findById, getMany and list; test 'shows the ledger live on every read until completed, through every entry write path' covers create, amount change, date move, account move, delete, and transfer create and delete)
- met: F1: a completed reconciliation is frozen, and update, delete and refresh are refused as invalid_transition (`CASE WHEN status = 'completed' THEN actual_cents ...`; `setStatus` now persists `actual_cents = ?, difference_cents = ?`; `assertNotCompleted(existing, 'updated'|'deleted'|'refreshed')`; test 'freezes a completed reconciliation...')
- met: F1: a non-completed reconciliation can still be updated, refreshed and deleted (test 'still lets a non-completed reconciliation be updated, refreshed and deleted')
- met: F2: settled plus pending never exceed the invoice total; an exceeding payment gets amount_exceeds_balance with remainingCents and amountCents (`const committed = sumForInvoice(invoice.id, 'settled') + sumForInvoice(invoice.id, 'pending'); ... throw new AmountExceedsBalanceError(remaining, input.amountCents)` inside the transaction; test asserts details { remainingCents: 400, amountCents: 500 })
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents = total - settled - pending, alongside existing fields (`pendingCents, outstandingCents: invoice.totalCents - paidCents - pendingCents`; invoices.test.ts and payments.test.ts balance assertions)
- met: F2: a failed or deleted payment frees its amount (only 'settled' and 'pending' are summed; test 'frees the amount when a payment fails or is deleted')
- met: F2: a settled payment cannot be deleted (invalid_transition from settled) (`if (existing.status === 'settled') throw new InvalidTransitionError('Payment', existing.status, 'deleted')`; test checks 409 and details.from === 'settled')
- met: F3: deleting a transfer removes its two entries in the same operation, restoring balances and counts; audit as today (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId); }` inside `transaction`; test 'deleting a transfer removes its two entries...' checks balances, counts, 404 on the entries and the audit actions)
- met: F3: deleting an account with dependents is refused with has_dependents and non-zero counts under entries, statements, payments, transfers, recurringRules, reconciliations; transfers counted as source or destination; an unreferenced account is still deleted (`dependents()` now runs six COUNT queries, including `from_account_id = ?1 OR to_account_id = ?1`, and keeps only non-zero counts; tests assert the full details object for destination and source accounts, and 204 for an unreferenced account)
- met: F4: attachments and notes with a non-existent target get a 400 validation error naming entityId, for every accepted entity type; existing targets are accepted; a batch with one dangling target writes nothing (`assertTargetExists` in both services throws `ValidationError(..., [{ path: 'entityId', ... }])`; tests loop over all four types per module and a batch test asserts total 0 afterwards)
- met: Existing tests updated only where they asserted the old behaviour; documentation kept in step; tests added for the four findings (Changed tests are the unmatched-complete, overpay, dangling-target and balance-shape ones; README and the per-module openapi descriptions were updated; new tests were added for all four findings)

Questions a reviewer would ask:

- Does `actualBalance` (used by refresh) compare `occurred_at <= as_of` the same way as `liveSource`? The two must agree if occurred_at can carry a time part.
- Do `createMany` for attachments and notes route through `create` inside one transaction? The diff only changes `create`.
- Are the entity-type enums for attachments (entry, invoice, payment, counterparty) and notes (account, entry, invoice, counterparty) exhaustive? The switches have no default, so any other accepted type would be rejected as dangling.
- Can a pending payment's amountCents or invoiceId be changed by PATCH, and if so where is the cap enforced?
- Were the OpenAPI schema for the invoice balance and the client and CLI types updated for pendingCents?

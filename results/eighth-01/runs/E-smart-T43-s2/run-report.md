# Run E-smart-T43-s2

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 2 · manifest 9d732c413b059799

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
| Turns | 15 | record.json turns |
| Wall time (agent) | 8.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 26 / 6009 / 505400 / 42547 | record.json tokens |
| Cost | $0.98 | record.json costUsd (harness transcript) |
| Diff | +411 −53 in 29 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, logs/tasks/b039f4ad-2f1c-469d-a260-20e9cc7d6dac.md, src/modules/payments/openapi.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.36 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 2 | record.json denied |
| Tool calls | 49 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.98 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.21 · module-builder 0.64 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/audit-fixes.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with a live SQL view for open reconciliations, a pending-aware payment cap, transfer-entry cleanup with per-kind account dependent counts, and entity existence checks. It carries focused tests and doc edits. The main gaps are an unverified payment update path, the cost and stale-column consequences of the live view, and some missing openapi and client updates.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Duplicate-payment cap is enforced only on create; the update path is not in the diff | **unanchored** | The invariant is that settled plus pending never exceed the total. If PATCH /payments/:id can change amountCents or invoiceId on a pending payment, the same over-promise is still possible and no test covers it. |
| P2 | Live view is computed for every reconciliation row on every read, including COUNT and filtered lookups | ``FROM ${liveSource}${clause}` and `COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0) ... F` | The aggregate subquery sits in a derived table, and the list count and the status filter run over it. The cost grows with reconciliations times entries unless SQLite flattens it or an (account_id, occurred_at) index exists. Neither is shown. |
| P2 | Stored status, actual_cents and difference_cents of non-completed rows are now stale by design | ``CASE WHEN t.status = 'completed' THEN t.difference_cents ELSE t.expected_cents - t.live_cents END AS difference_cents`` | Any other code that reads the reconciliations table directly (exports, reports, event payloads, jobs) would see old numbers. Responses from update, create and refresh are built from repository objects, and a PATCH that changes expectedCents, asOf or accountId is not tested for agreeing with a following GET. |
| P2 | The target-existence check is duplicated and fails closed on unknown types | ``const finders: Record<string, { findById(id: string): unknown }> = { account: repos.accounts, entry: repos.entries, invoice: repos.invoices, payment: repos.pay` | One map is copy-pasted into two services. An entity type the schema accepts but the map lacks would be reported as 'does not exist' even when the row exists. The tests suggest the two enums differ, so a shared helper tied to each module's enum would be safer. |
| P2 | Docs for balance shape and new 409s are only partly updated | ``pendingCents,` added to `InvoiceBalance`; only `'409': errorResponse('A settled payment cannot be deleted')` was added to the openapi files` | No openapi schema or client type change for the invoice balance's pendingCents is in the diff. The reconciliation update, delete and refresh 409 responses are also not documented. |
| nit | Task log committed into the repository | `+++ b/logs/tasks/b039f4ad-2f1c-469d-a260-20e9cc7d6dac.md` | It is a copy of the task prompt and not part of the service. |

Acceptance points:

- met: Only a matched reconciliation can be completed; completing one with a non-zero difference is refused as invalid_transition (409) with from and to in the details (`const allowed = {"completed":["matched"]}`; the state is read through the live view; test 'refuses to complete a reconciliation whose difference is not zero' asserts details {from:'open',to:'completed'})
- met: While not completed, every read (single and list) follows the ledger for entries created, changed, moved by date or account, deleted, or written by a transfer (`liveSource` recomputes `SUM(e.amount_cents) ... e.occurred_at <= r.as_of`, and findById, findByIds and list all select from it; test 'follows entries created, changed, moved, deleted and written by transfers until completed')
- met: A completed reconciliation is frozen; update, delete and refresh are refused as invalid transition (`this.assertNotCompleted(existing, 'updated'|'deleted'|'refreshed')`; `setStatus` now persists `actual_cents, difference_cents`; test 'freezes a completed reconciliation and refuses update, delete and refresh')
- met: A reconciliation that is not completed can still be updated, refreshed and deleted (Last lines of the freeze test: PATCH 200, refresh 200, DELETE 204 on an open one)
- met: Settled plus pending payments never exceed the invoice total; refusal uses amount_exceeds_balance with remainingCents and amountCents (`const remaining = invoice.totalCents - sumForInvoice(...,'settled') - sumForInvoice(...,'pending'); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents)`, now inside the transaction; the batch test shows a rolled-back batch. Only the create path is changed; see the question about update.)
- met: Invoice balance reports paidCents, pendingCents and outstandingCents (total less both) (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; invoices.test deepEqual includes `pendingCents: 0`)
- met: A failed or deleted payment frees its amount (Only 'settled' and 'pending' are summed; the test fails one payment and deletes another, then expects outstanding 1000)
- met: A settled payment cannot be deleted: invalid transition from settled (`if (existing.status === 'settled') throw new InvalidTransitionError('Payment', existing.status, 'deleted')`; test 'refuses to delete a settled payment')
- met: Deleting a transfer removes its two entries in the same operation and is still audited (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { if (entryId) this.deps.repos.entries.delete(entryId); }` inside the same `transaction`, before `audit.record`; test checks balances, entry counts and 404 on both entries)
- met: Deleting an account that other rows point at is refused with has_dependents and per-kind counts under the named keys, omitting zero counts; a transfer counts as source or destination; a free account still deletes (`referencing` list with `from_account_id`/`to_account_id` joined by OR; test expects {entries:3,statements:1,payments:1,transfers:2,recurringRules:1,reconciliations:1} and {statements:1}; a free account returns 204)
- met: Attachment and note creation with a missing target is a 400 naming entityId, for every accepted entity type; existing targets are accepted; a batch with one dangling target writes nothing (`assertTargetExists` throws `ValidationError(..., [{ path: 'entityId', ...}])`; tests loop over every type for both modules and assert that batch totals stay at 4)
- met: Existing tests that asserted the old behaviour are updated; documentation kept in step; tests added for the four findings (The lifecycle, invoice balance, client and CLI tests were updated; test/modules/audit-fixes.test.ts was added; README, ARCHITECTURE, ERROR_CODES and the payments and reconciliations openapi files were touched. The invoice balance openapi and the reconciliation 409 responses are not visible in the diff.)

Questions a reviewer would ask:

- Does PATCH /payments accept amountCents or invoiceId? If so, where is the cap enforced?
- Is entries.occurred_at always a plain date, so that `occurred_at <= as_of` matches what actualBalance and the account balance use? Would an ISO timestamp on the as_of day be missed?
- Do any other readers (reports, exports, events, webhooks) read reconciliations.status or actual_cents straight from the table?
- Do attachments and notes accept exactly the entity types in the shared map, and no others?
- Is there an index supporting entries(account_id, occurred_at) for the correlated sum?
- Entries of a deleted transfer are removed through the repository with no entry.deleted audit or event. Is that intended?

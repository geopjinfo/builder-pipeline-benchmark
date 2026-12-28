# Run E-smart-T43-s5

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 5 · manifest 9d732c413b059799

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
| Turns | 18 | record.json turns |
| Wall time (agent) | 11.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 34 / 7174 / 680571 / 44068 | record.json tokens |
| Cost | $1.02 | record.json costUsd (harness transcript) |
| Diff | +419 −45 in 29 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, logs/tasks/d55d606c-bf90-49a1-b158-44916ba3173f.md, src/modules/invoices/repository.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts, src/modules/transfers/openapi.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.36 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 47 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.02 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.26 · module-builder 0.64 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/audit-findings.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with live-computed reconciliation reads, a pending-aware payment cap, transfer-entry cascade and per-kind account dependents, and entityId existence checks, all backed by focused tests that pass. The remaining risks are unverifiable from the diff: the fixed type map may reject valid entity types, payment update paths may bypass the cap, and the live date comparison may differ from the old actualBalance.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Entity types missing from the lookup map are rejected even if the target exists | ``const repos: Record<string, { exists(id: string): boolean }> = { account: ..., entry: ..., invoice: ..., payment: ..., counterparty: ... }; if (!repos[entityTy` | The map holds five types. If the attachment or note entityType enum accepts any other type, every create for it now fails with 400, which would be a regression. The diff does not show the enum, so this cannot be confirmed. The tests also leave gaps: attachments are not tested with 'account' and notes are not tested with 'payment'. |
| P2 | Payment update and other pending-creating paths are not shown to enforce the new cap | **unanchored** | Only the create path in payments/service.ts gets the pending-aware check. If PATCH can change amountCents on a pending payment, or a failed payment can be moved back to pending, settled plus pending could exceed the invoice total again. The diff neither touches nor tests these paths. |
| P2 | Live SQL date comparison must match the existing actualBalance semantics | ``e.occurred_at <= reconciliations.as_of`` | If occurred_at stores a full timestamp and as_of is a date, a plain string comparison would exclude entries on the as_of day. Tests use only whole dates. The existing `actualBalance` is not in the diff, so I cannot check that the live read and the value stored at completion agree. |
| P2 | Stored status and numbers for non-completed reconciliations are now stale by design | ``const storedColumns = '... actual_cents, difference_cents, status ...'` vs `columns = ... AS status`` | Only the repository's SELECTs compute live values. Any code that reads the reconciliations table directly (reports, other modules, raw SQL) will see stale actual, difference and status for rows that are not completed. |
| nit | Duplicated existence-lookup code in two services | ``private assertEntityIdExists(entityType: string, entityId: string): void {` (attachments/service.ts and notes/service.ts)` | The same map is copied in both services, so a new entity type has to be added in two places. |
| nit | Task copy committed under logs/ | ``logs/tasks/d55d606c-bf90-49a1-b158-44916ba3173f.md`` | A copy of the task prompt is added to the repository and is unrelated to the behaviour change. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a non-zero difference is a 409 invalid transition with from/to in details (`if (to === 'completed' && existing.differenceCents !== 0) { throw new InvalidTransitionError('Reconciliation', existing.status, to); }`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, invalid_transition and details {from:'open', to:'completed'})
- met: F1: while not completed, every read (single and list) shows the live ledger: actual, difference and status follow entries created, changed, moved by date or account, deleted, or written by transfers (`const liveActual = `CASE WHEN status = 'completed' THEN actual_cents ELSE COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = reconciliations.account_id AND e.occurred_at <= reconciliations.as_of), 0) END``; the `columns` select list is built from it; test 'follows entries created, changed, moved, deleted and written by transfers' covers each case and the list filter ?status=)
- met: F1: a completed reconciliation is frozen; update, delete and refresh are 409 invalid transitions (`this.assertNotCompleted(existing, 'updated')`, `'deleted'`, `'refreshed'`; setStatus now writes `actual_cents = ?, difference_cents = ?` at completion; test 'freezes a completed reconciliation and refuses update, delete and refresh')
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed' (200, 200, 204))
- met: F2: settled plus pending payments never exceed the invoice total; refused with the over-balance code, details carry remainingCents and amountCents (`const outstanding = invoice.totalCents - paidCents(...) - pendingCents(...)`; test asserts 422, 'amount_exceeds_balance', details {remainingCents: 2000, amountCents: 2500})
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents (total less both) alongside existing fields (`return { ..., paidCents, pendingCents, outstandingCents: invoice.totalCents - paidCents - pendingCents }`; invoices.test.ts deepEqual updated)
- met: F2: a failed or deleted payment frees its amount (pendingCents sums only status='pending'; test 'frees the amount when a payment fails or is deleted')
- met: F2: a settled payment cannot be deleted (409 invalid transition from settled) (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`; test asserts details.from === 'settled')
- met: F3: deleting a transfer removes its two entries in the same operation; audited as before (inside the existing `transaction(...)`: `for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId); }` after `transfers.delete(id)`; test checks balances, entryCount 0, entries 404, 'transfer.deleted' audit row)
- met: F3: deleting an account with dependents is a has_dependents refusal with per-kind counts under the six keys, zero kinds omitted, transfers counted from either side; unreferenced account still deleted (`['transfers', 'SELECT COUNT(*) ... WHERE from_account_id = ? OR to_account_id = ?', 2]`, `if (count > 0) counts[key] = count`; tests assert the full six-key object, {entries:1, transfers:1} for the source account, {statements:1}, and 204 for a free account)
- met: F4: creating an attachment or note whose target does not exist is a 400 validation error naming entityId (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', message: ... }])` in both services; tests loop over entity types and assert details[0].path === 'entityId')
- met: F4: existing target accepted as before; batch with one dangling target writes nothing (test asserts 201 for a real target; batch with a missing id gives 400 and `pagination.total` 0)
- met: Existing tests updated only where they asserted the old behaviour; docs kept in step; tests added for the four findings (fixtures changed in invoice-lifecycle, payments, reconciliations, attachments and notes tests; README, ERROR_CODES.md and two openapi summaries edited; new test/modules/audit-findings.test.ts)

Questions a reviewer would ask:

- Which entityType values do attachments and notes accept? Does the five-type map cover all of them?
- Can PATCH /payments change amountCents, or can a payment return to pending after failing? If so, where is the cap enforced?
- How is occurred_at stored (date or timestamp), and does the live SQL match what actualBalance used before?
- Does anything read reconciliations.status, actual_cents or difference_cents outside this repository's SELECTs?
- Does a batch of payments see earlier rows of the same batch when it checks the pending total?

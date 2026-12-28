# Run E-smart-T43-s9

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 9 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 447/447 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 25 | record.json turns |
| Wall time (agent) | 9.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 46 / 7789 / 935951 / 38762 | record.json tokens |
| Cost | $0.97 | record.json costUsd (harness transcript) |
| Diff | +427 −49 in 26 files | record.json diff |
| Scope | superset; extra files: logs/tasks/c2081c67-18d4-436c-baec-33397d84bd59.md, src/modules/invoices/repository.ts, src/modules/reconciliations/repository.ts; forbidden touched: none; patch size ratio 2.42 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 3 | record.json denied |
| Tool calls | 53 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.97 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.29 · module-builder 0.55 | transcript, by parent_tool_use_id |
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

Summary: The change meets all four findings: live reconciliation reads with a frozen completed state, a pending-aware payment cap, cascading transfer delete with per-kind account dependents, and target existence checks, with tests that cover each. Remaining concerns are the unchecked payment amount edit path, a fail-closed map of entity types, the cost of the live reconciliation query, and unseen refresh handling.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Payment amount edits are not checked against the cap | **unanchored** | The cap is enforced only in create. If PATCH /payments/:id can change `amountCents` on a pending payment, settled plus pending can again exceed the invoice total, which the finding forbids. The diff neither guards nor tests this. If the field is not updatable, this is moot. |
| P2 | Unmapped entity types fail closed with a misleading message | ``if (!targets[entityType]?.findById(entityId)) { throw new ValidationError('Invalid note', [{ path: 'entityId', message: `${entityType} does not exist` }]);`` | `targets` is a `Record<string, ...>` with five entries. Any entity type the schema accepts but the map omits is rejected as 'does not exist' even when the row exists. The note version widens its parameter with `\| 'payment'`, so the author was unsure which types are valid. Nothing makes the map exhaustive at compile time. |
| P2 | Live reconciliation view computes the sum for every row on each read | ``FROM (SELECT r.*, COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0) AS total FROM reconci` | The subquery is wrapped in derived tables, and count, filter and ORDER BY/LIMIT all run over it. Unless SQLite pushes predicates down, list reads cost O(reconciliations x entries). Correct, but there is no index or benchmark mentioned. |
| P2 | Transfer delete removes entries via the repository, bypassing entry-level cleanup | ``this.deps.repos.entries.delete(entryId);`` | If the entry service does extra work on delete (tag links, attachments or notes pointing at the entry, an entry.deleted event), none of it runs. A tagged transfer entry could hit a foreign key and return a 500. The task says the delete is 'audited as today', so skipping entry events is arguably in scope, but the dependents case is not covered. |
| nit | Task prompt copy committed under logs/ | ``+++ b/logs/tasks/c2081c67-18d4-436c-baec-33397d84bd59.md`` | A copy of the task prompt, with a line addressed to an agent, is added to the repository. It is unrelated to the service change. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; a non-zero difference is refused as invalid transition (409) with from/to details (`const allowed = {"completed":["matched"]}`; test 'refuses to complete a reconciliation whose difference is not zero' asserts `{ from: 'open', to: 'completed' }`)
- met: F1: while not completed, single reads and lists show the live ledger (actual, difference, status) for entries created, changed, moved by date or account, deleted, or written by transfers (`liveSource` computes `SUM(e.amount_cents) ... e.occurred_at <= r.as_of`, and is used in findById, findByIds and list; test 'follows every entry change while the reconciliation is not completed' covers patch, date move, account move, delete and transfer)
- met: F1: a completed reconciliation is frozen; update, delete and refresh are refused as invalid transition (`CASE WHEN status = 'completed' THEN actual_cents ...`; `this.assertNotCompleted(existing, 'updated')` / `'deleted'`; test 'freezes a completed reconciliation...' asserts 409 for PATCH, DELETE and refresh. The refresh guard is not in this diff, so it is presumably an existing path.)
- met: F1: a non-completed reconciliation can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed')
- met: F2: settled plus pending never exceed the invoice total; an over-limit payment is refused with the catalogue code and details remainingCents/amountCents (`const remaining = invoice.totalCents - paidCents - pendingCents; if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents)`, inside the transaction; test asserts `{ remainingCents: 400, amountCents: 500 }`)
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents (total less both) alongside the existing fields (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; `pendingCents` added to InvoiceBalance; invoices.test updated)
- met: F2: a failed or deleted payment frees its amount; a settled payment cannot be deleted (invalid transition from settled) (pendingCents only sums `status = 'pending'`; `throw new InvalidTransitionError('Payment', existing.status, 'deleted')`; tests 'frees the amount...' and 'refuses to delete a settled payment')
- met: F3: deleting a transfer removes its two entries in the same operation; balances and counts return; delete is audited (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) ... this.deps.repos.entries.delete(entryId)` inside the transaction; test checks balances, entryCount, 404 on both entries and the 'transfer.deleted' audit row)
- met: F3: deleting an account with dependents is refused with has_dependents and per-kind counts under the six named keys, omitting zero counts; transfers count source or destination; an unreferenced account is still deleted (`kinds` array with `from_account_id = ? OR to_account_id = ?` and `if (count > 0) counts[key] = count`; test asserts `{ entries: 2, statements: 1, payments: 1, transfers: 2, recurringRules: 1, reconciliations: 1 }`)
- met: F4: creating an attachment or note whose target does not exist is a 400 naming `entityId`, for every accepted entity type; existing targets are accepted; a batch with one dangling target writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])` in both services; per-type tests; test 'writes nothing from a batch with one dangling target')
- met: Existing tests updated only where they asserted the old behaviour; docs kept in step; tests added for the four findings (README rows for DELETE, invoice balance, refresh and attachments changed; new test/modules/ledger-audit.test.ts; fixtures adjusted (createTarget, amounts))

Questions a reviewer would ask:

- Where is the refresh-of-completed refusal implemented? The diff shows no service change for refresh, yet the test expects 409. Does refresh route through update?
- Is `entries.occurred_at` date-only or a full timestamp? With timestamps, `occurred_at <= r.as_of` would exclude entries on the as_of day itself.
- Can PATCH /payments change `amountCents` or `invoiceId` on a pending payment, and if so what stops it exceeding the invoice total?
- Which entity types do the attachment and note schemas accept? Is the `targets` map exactly that set?
- Can transfer entries be tagged, attached or noted, and what happens to those links when the transfer is deleted?

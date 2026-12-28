# Run E-smart-T43-s6

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 6 · manifest 9d732c413b059799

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
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 15 | record.json turns |
| Wall time (agent) | 9.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 26 / 5945 / 456983 / 34819 | record.json tokens |
| Cost | $0.90 | record.json costUsd (harness transcript) |
| Diff | +379 −40 in 26 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, logs/tasks/e02424fb-e5b6-46dc-96a0-bb4a7342f42c.md, src/modules/reconciliations/repository.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.13 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 46 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.90 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.20 · module-builder 0.61 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings with small, targeted edits, and the new and updated tests cover each expected behaviour, including freezing completed reconciliations and the pending-payment cap. The main weaknesses are the table-wide UPDATE run on every reconciliation read, uneven test coverage of the dependent keys, and a stray task log committed with the change.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Every reconciliation read performs a table-wide write | ``private syncLive(): void { execute(this.db, `UPDATE reconciliations SET actual_cents = (SELECT COALESCE(SUM(e.amount_cents), 0) FROM entries e WHERE ...) WHERE` | A GET on one reconciliation recomputes and rewrites every non-completed reconciliation, each with a correlated SUM over entries. Cost grows with open reconciliations times entries on every read. Reads also become writes, and updated_at is not touched. It meets the stated behaviour but scales poorly; computing on read, or syncing only the rows being returned, would be safer. |
| P2 | Dependent-count tests leave several keys and one branch unexercised | ``['statements', 'statements', 'account_id = ?'], ... ['recurringRules', 'recurring_rules', 'account_id = ?']` versus the test's `{ entries: 1, payments: 1, tran` | Neither statements nor recurringRules is covered, and the transfer case only has the account as destination, never as source. The attachments batch with a dangling target is also untested. Mistakes in those keys or branches would pass the suite. |
| P2 | Entity-type allowlist is a hard-coded copy in two services and rejects unmapped types as missing | ``const repo = lookup[entityType]; if (!repo \|\| !repo.findById(entityId)) { throw new ValidationError(...'does not exist' ...` (attachments and notes services)` | If either schema's entityType enum contains a type outside account, entry, invoice, payment and counterparty, valid targets of that type would be refused. The same map is duplicated in both services and can drift from the schemas. |
| nit | Stray task log committed | ``logs/tasks/e02424fb-e5b6-46dc-96a0-bb4a7342f42c.md` (new file containing the task prompt)` | This is a copy of the task text, not product code or documentation, and does not belong in the change. |
| nit | Param count inferred from the SQL text | ``const params = condition.includes(' OR ') ? [id, id] : [id];`` | Deriving bind parameters by string-matching the condition is fragile; put the parameter count in the refs tuple. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a nonzero difference is 409 invalid_transition with from and to in the details (`const allowed = {"completed":["matched"]}`; test 'refuses to complete a reconciliation whose difference is not zero' asserts details {from:'open',to:'completed'}. transition() reads through get(), which calls findById and syncLive, so the status it checks is current.)
- met: F1: a non-completed reconciliation always reads as the ledger is now, alone or in a list, after entries are created, changed, moved, deleted or written by a transfer (`syncLive()` recomputes actual_cents from `entries e WHERE e.account_id = reconciliations.account_id AND e.occurred_at <= reconciliations.as_of` and is called in findById, findByIds and list. Tests 'follows entries created, moved, changed and deleted until completed' and 'follows a transfer and freezes once completed' cover this. Reads outside these three methods are not visible in the diff.)
- met: F1: a completed reconciliation is frozen, and update, delete and refresh are refused as invalid_transition; non-completed ones can still be updated, refreshed and deleted (`WHERE status != 'completed'` in syncLive; `this.assertNotCompleted(existing, 'updated'|'deleted'|'refreshed')`; tests 'follows a transfer and freezes once completed' and 'still updates, refreshes and deletes a reconciliation that is not completed'.)
- met: F2: settled plus pending payments never exceed the invoice total; a refused payment returns amount_exceeds_balance with remainingCents and amountCents (`invoice.totalCents - sumForInvoice(invoice.id, 'settled') - sumForInvoice(invoice.id, 'pending')`; test asserts details {remainingCents:2000, amountCents:2500}.)
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents (total less both), alongside the existing fields (`pendingCents` added to InvoiceBalance; `outstandingCents: invoice.totalCents - paidCents - pendingCents`; test asserts [0, 3000, 2000].)
- met: F2: a failed or deleted payment frees its amount; a settled payment cannot be deleted (invalid transition from settled) (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`; tests cover fail then recreate, delete then recreate, and the settled delete with details {from:'settled',to:'deleted'}.)
- met: F3: deleting a transfer removes its two entries in the same operation, so balances and entry counts return to what they were and the entries cannot be read; the delete is still audited (Inside the existing transaction: `for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId); }` followed by the unchanged audit.record. The test checks balances, counts and 404 on both entries.)
- met: F3: deleting an account that other rows point at returns the dependents code with one count per kind under the six named keys, omitting zero counts, with a transfer counted on either side; an unreferenced account is still deleted (The `refs` array covers statements, payments, transfers (`from_account_id = ? OR to_account_id = ?`), recurringRules and reconciliations, and entries were already counted. The test asserts {entries:1, payments:1, transfers:1, reconciliations:1}, and a plain delete returns 204.)
- met: F4: an attachment or note whose target is missing from its entity type's table is a 400 validation error naming entityId, for every accepted type; existing targets are accepted; a batch with one dangling target writes nothing (`throw new ValidationError('Invalid note', [{ path: 'entityId', ... }])`; tests loop over the entity types for both modules and check a notes batch with one dangling target writes nothing. The attachments batch has no dangling-target test.)
- met: Existing tests that asserted the old behaviour are updated, documentation is kept in step, and tests are added for the four findings (The changed test fixtures and expectations (invoice-lifecycle outstanding 0, the helpers' createTargetFor), the README and ERROR_CODES edits, and the new test/modules/ledger-audit.test.ts.)

Questions a reviewer would ask:

- Does update() on a reconciliation (changing expectedCents, asOf or accountId) return a row that is already in sync, or only the next read? Where does the response get its difference and status?
- Are there reconciliation reads that bypass findById, findByIds and list (reports, events, stats, by-account queries) and would show stale numbers for a non-completed row?
- Can a pending payment's amountCents or invoiceId be changed through PATCH, and if so is the total-cap check applied there as well?
- Are the entity types accepted by the attachment and note schemas exactly the five in the lookup map?
- Does deleting a transfer's entries directly through the repository need to skip any rule the entry service enforces, such as strict-account or reconciliation checks, or event publishing?

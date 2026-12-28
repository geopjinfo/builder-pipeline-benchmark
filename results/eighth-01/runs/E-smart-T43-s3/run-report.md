# Run E-smart-T43-s3

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 3 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 449/449 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 15 | record.json turns |
| Wall time (agent) | 9.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 28 / 6512 / 553556 / 42038 | record.json tokens |
| Cost | $0.97 | record.json costUsd (harness transcript) |
| Diff | +420 −43 in 32 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, logs/tasks/530da187-bec2-480d-add9-c65515201182.md, src/modules/invoices/repository.ts, src/modules/payments/openapi.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.35 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 46 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.97 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.22 · module-builder 0.62 | transcript, by parent_tool_use_id |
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

Summary: The change covers most of the four findings with tidy SQL-derived live reconciliation reads, an extended payment cap, transfer-entry cascade, account dependent counts and target-existence checks, with tests for each. However, completion does not snapshot the live numbers, so a reconciliation that became matched after creation can be completed and then read with stale actual and a non-zero difference, and the tests avoid that case.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Completing a reconciliation does not snapshot the live numbers, so the frozen values can be stale or inconsistent | ``CASE WHEN status = 'completed' THEN actual_cents ELSE COALESCE((SELECT SUM(e.amount_cents) ...` and `const updated = this.deps.repos.reconciliations.setStatus(` | Once completed, reads return the stored `actual_cents` and `difference_cents`. The diff does not make `setStatus` write the live values at completion. Create a reconciliation with expected 1000 and no entries, so the stored actual is 0. Add a 1000 entry, so the live read says matched, then complete it. It will then read as completed with actual 0 and difference 1000, which contradicts 'only a matched reconciliation can be completed' and the frozen-numbers requirement. Every added or changed test creates the entry before the reconciliation, so none of them hits this path. |
| P1 | Payment amount update is not visibly re-checked against the invoice total | **unanchored** | The cap is enforced only in `create` (`if (input.amountCents > outstanding)`). If a pending payment's amountCents can be changed through update, the invariant 'settled and pending never exceed the total' can still be broken, and the diff neither guards that path nor tests it. |
| P2 | Refresh-of-completed refusal has no visible implementation | ``for (const response of [await patch(...), await post(`/reconciliations/${rec.id}/refresh`), ...]) { assert.equal(response.statusCode, 409);`` | The diff changes update, delete and transition, but not refresh. The test claims refresh returns invalid_transition. Whether that holds because of existing code or by accident is not shown, and the change does not show how refresh interacts with the new live read. |
| P2 | Existence check runs outside the transaction and only in create; batch path not shown | ``this.assertEntityExists(input.entityType, input.entityId);
    return transaction(this.deps.db, () => {`` | The batch guarantee ('writes nothing') depends on createMany either calling `create` or having its own check. That is not visible in the diff, although a test covers it. |
| P2 | Documentation does not describe the new behaviour for reconciliations, notes or attachments | ``summary: 'Delete a payment (a settled payment cannot be deleted: invalid_transition)'`` | No openapi or README text says that reconciliation reads are now live, that update, delete and refresh are refused once completed, that notes and attachments return 400 on a missing target, or that payment create returns the amount-exceeds code for pending payments. |
| nit | Duplicated and string-sniffing code | ``const params = condition.includes('OR') ? [id, id] : [id];` and the identical `assertEntityExists` bodies in attachments and notes services` | Branching on a substring of the SQL fragment is fragile. The same lookup table is copy-pasted in two services, and the live-SQL `liveActual` subquery is expanded three times per row. |
| nit | Task prompt log committed into the repository | ``logs/tasks/530da187-bec2-480d-add9-c65515201182.md` (new file)` | It only repeats the task text, including a tooling instruction, and has no place in the service repo. |

Acceptance points:

- met: Only a matched reconciliation can be completed; completing one with a non-zero difference is refused as invalid_transition 409 with from/to in details (`if (to === 'completed' && existing.differenceCents !== 0) { throw new InvalidTransitionError('Reconciliation', existing.status, to); }`; test 'refuses to complete an open reconciliation with a difference' asserts details {from:'open',to:'completed'})
- met: While not completed, every read (single and list) shows live actual, difference and status from entries of the account dated on or before as_of (`const liveActual = "CASE WHEN status = 'completed' THEN actual_cents ELSE COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = reconciliations.account_id AND e.occurred_at <= reconciliations.as_of), 0) END"` used in findById, findByIds and list; test 'shows entry create, update, date move, account move and delete live in get and list')
- NOT met: A completed reconciliation is frozen: numbers do not move (Reads return the stored `actual_cents`/`difference_cents` when completed, but the diff does not change `setStatus`, so nothing snapshots the live numbers at completion (see finding 1). The freeze test only passes because the entry exists before the reconciliation is created.)
- met: Update, delete and refresh of a completed reconciliation are refused as invalid_transition (update/delete guards `if (existing.status === 'completed') { throw new InvalidTransitionError(...) }`. Refresh has no visible change in the diff; the test 'freezes a completed reconciliation' asserts 409 for it.)
- met: A non-completed reconciliation can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed')
- met: Settled plus pending payments never exceed the invoice total; refusal uses the catalogue code with remainingCents and amountCents (`const outstanding = invoice.totalCents - paidCents(...) - pendingCents(...)`; `if (input.amountCents > outstanding) throw new AmountExceedsBalanceError(outstanding, input.amountCents)`; test asserts details {remainingCents:1000, amountCents:1500})
- met: Invoice balance reports paidCents, pendingCents, outstandingCents = total - paid - pending (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; invoices.test.ts deepEqual updated)
- met: A failed or deleted payment frees its amount (pendingCents sums only status='pending'; test 'frees the amount when a pending payment fails or is deleted')
- met: A settled payment cannot be deleted: invalid_transition from settled (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`)
- met: Deleting a transfer removes its two entries in the same transaction, audited as before (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId); }` inside `transaction(...)`; test restores balances and checks audit)
- met: Deleting an account with dependents is refused with has_dependents and non-zero counts under the six keys; transfers count both directions (`['transfers', 'transfers', 'from_account_id = ? OR to_account_id = ?']`; test asserts {entries:2, statements:1, payments:1, transfers:2, recurringRules:1, reconciliations:1})
- met: Attachment/note with a non-existent target is a 400 naming entityId for every entity type; an existing target is accepted; a batch with one dangling target writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])`; audit-entity-targets.test.ts loops over every type in attachmentEntityTypes/noteEntityTypes and includes a batch test. How the batch route reaches this check is not visible in the diff.)
- met: Existing tests updated only where they asserted the old behaviour; docs kept in step; tests added for all four findings (Four audit-*.test.ts files; README and ERROR_CODES updated; openapi summaries edited for payment delete and reconciliation complete)

Questions a reviewer would ask:

- What does `setStatus` write on completion? Should it persist the live actual and difference at that moment so the frozen numbers match what was signed off?
- Can a pending payment's amount or invoice be changed through update, and if so, where is the cap enforced?
- What makes refresh of a completed reconciliation return invalid_transition, given that the diff does not touch refresh?
- Does createMany go through `create` (and its entity check) inside a single transaction for notes and attachments?
- Is `occurred_at <= as_of` comparing like with like (date vs timestamp), as the previously stored computation did?

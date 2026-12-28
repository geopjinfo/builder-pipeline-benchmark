# Run E-smart-T43-s1

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 1 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 437/437 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 16 | record.json turns |
| Wall time (agent) | 8.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 28 / 6373 / 521655 / 40120 | record.json tokens |
| Cost | $0.97 | record.json costUsd (harness transcript) |
| Diff | +359 −49 in 26 files | record.json diff |
| Scope | superset; extra files: logs/tasks/efed571e-0daf-42a1-bed5-30bd76d0b5f2.md, src/modules/invoices/repository.ts, src/modules/reconciliations/repository.ts; forbidden touched: none; patch size ratio 2.07 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 47 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour: the list is the plan, no planner; touches accounts, attachments, invoices, notes, payments, reconciliations, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.97 | record.json modelUsage |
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

Summary: The change closes the four findings with sound mechanics: a live SQL view for open reconciliations that freezes on completion, a pending-aware payment cap checked inside the transaction, transfer entries removed in the same transaction, and per-kind dependents counts on accounts. The main gap is finding 4: the existence lookup covers only five entity types and fails closed for any other the schema accepts, and the tests do not cover every type; the transfer-entry delete path and the as_of date boundary also deserve confirmation.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Unmapped entity types would be silently rejected as 'does not exist' | `const repos: Record<string, { exists(id: string): boolean }> = { account: ..., entry: ..., invoice: ..., payment: ..., counterparty: ... }; if (!repos[entityTyp` | The parameter is typed as the schema's entityType union, but the lookup table is typed Record<string, ...>, so the compiler will not flag a missing key. If the schema accepts any type beyond these five (for example statement, transfer or budget), every such request fails with 400 'does not exist' even when the row exists. That breaks 'one whose target exists is accepted as today'. The tests never create a target of any type outside the five. |
| P2 | Transfer delete removes entries through the repository, which may skip dependent rows and entry-level audit and events | `this.deps.repos.entries.delete(entryId);` | The entries are deleted with no entry audit record or event, unlike the entry service's own delete (assumed, not shown). If tags, attachments, notes or other rows reference those entries, the delete may hit an FK error, which is the 500 class this task is closing. Nothing in the tests covers a transfer entry that carries a tag or attachment. |
| P2 | Live balance date comparison may differ from the existing actualBalance | `e.occurred_at <= r.as_of` | This is a raw string comparison. If occurred_at is stored as a timestamp and as_of as a date, entries on the as_of day itself would be excluded, and the live value would disagree with `actualBalance()`, which refresh still uses. The tests only use dates well before as_of, so the boundary day is not covered. |
| P2 | Live source recomputes the entry sum three times per row for every read and for the list count | `CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE ${liveActual} END ... ELSE r.expected_cents - ${liveActual} END ... WHEN r.expected_cents - ${liveActu` | Each reconciliation row runs the correlated subquery up to three times, and list() runs it again for COUNT(*). This is correct, but it may be slow without an index on entries(account_id, occurred_at). |
| nit | assertTargetExists is duplicated verbatim in the attachment and note services | `private assertTargetExists(entityType: CreateAttachmentInput['entityType'], entityId: string): void {` | The same lookup table appears in both services, so adding or fixing an entity type has to be done twice. This duplication is what makes the unmapped-type risk easier to miss. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; non-zero difference refused as invalid transition (409, from/to in details) (`if (to === 'completed' && existing.differenceCents !== 0) { throw new InvalidTransitionError('Reconciliation', existing.status, to); }`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, invalid_transition, {from:'open',to:'completed'})
- met: F1: non-completed reconciliations read live (alone and in a list) after entries are created, changed, moved, deleted or written by a transfer (findById, findByIds and list all read `FROM ${liveSource}`; `liveActual` sums entries with `e.account_id = r.account_id AND e.occurred_at <= r.as_of`; test 'follows entries created, changed, moved, deleted and written by transfers')
- met: F1: completed reconciliation is frozen; update, delete and refresh refused as invalid transition (`this.assertNotCompleted(existing, 'updated' | 'deleted' | 'refreshed')`; `CASE WHEN r.status = 'completed' THEN r.actual_cents ...`; `this.deps.repos.reconciliations.setActual(id, existing.actualCents)` before completing; test 'freezes a completed reconciliation...')
- met: F1: a non-completed reconciliation can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed')
- met: F2: settled plus pending never exceed the invoice total; refusal carries remainingCents and amountCents (`const remaining = invoice.totalCents - paidCents(...) - pendingCents(...); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents)`, moved inside the transaction; test asserts details {remainingCents:2000, amountCents:2500})
- met: F2: balance reports paidCents, pendingCents and outstandingCents (total less both) (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; invoices.test.ts balance shape updated)
- met: F2: failed or deleted payment frees its amount; settled payment cannot be deleted (invalid transition from settled) (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`; tests assert {from:'settled',to:'deleted'} and freed balances after fail and delete)
- met: F3: deleting a transfer removes its two entries in the same operation, audited as today (inside the same `transaction`: `this.deps.repos.entries.delete(entryId)` for debit and credit; the `transfer.deleted` audit record is unchanged; test checks balances and entry counts return to [0,0] and the entries read 404)
- met: F3: deleting an account with dependents is refused with has_dependents and a count per kind (entries, statements, payments, transfers, recurringRules, reconciliations); omitted when zero; transfers count as source or destination; unreferenced account still deleted (`referencing` list; transfers use `from_account_id = ? OR to_account_id = ?`; counts are set only when > 0; test asserts the full details object, a source-only case and a free-account 204)
- NOT met: F4: attachment or note with a non-existent target is a 400 naming entityId, for every entity type accepted; existing target accepted; batch with a dangling target writes nothing (`assertTargetExists` maps only account, entry, invoice, payment and counterparty, and any other key makes `repos[entityType]?.exists(entityId)` falsy so it is rejected. The tests cover 4 types for attachments and 4 for notes, and neither list includes all 5. Batch rollback is tested for attachments and notes with counterparty targets.)
- met: Existing tests updated only where they asserted the old behaviour; docs updated; tests added for the four findings (README rows updated; test/modules/audit-fixes.test.ts added; helpers create real targets for attachments and notes)

Questions a reviewer would ask:

- Which entity types do the attachment and note schemas accept? Is each one mapped in assertTargetExists, and is there a test for each type, including account for attachments and payment for notes?
- Can a payment's amountCents, invoiceId or status be changed through PATCH or another transition? If so, is the settled-plus-pending cap enforced there too? The diff only guards create.
- Can a transfer's entries carry tags, attachments, notes or other FK references? Does entries.delete handle them when the transfer is deleted?
- Is occurred_at stored as a date or a timestamp? Does `occurred_at <= as_of` match what `actualBalance()` computes on the as_of day?
- What do setActual and setStatus write to the stored difference and status columns? Is it intended that completion freezes the live numbers via `setActual(id, existing.actualCents)`?

# Run E-plain-T43-s2

Arm E-plain (builder-pipeline-plain) · task T43 (integrity-audit) · seed 2 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 442/442 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 29 | record.json turns |
| Wall time (agent) | 7.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 58 / 22982 / 2381320 / 108270 | record.json tokens |
| Cost | $0.90 | record.json costUsd (harness transcript) |
| Diff | +381 −63 in 28 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, src/modules/invoices/repository.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts, src/modules/targets.ts, src/modules/transfers/openapi.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.25 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 28 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.90 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.76 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with a live SQL view for open reconciliations, a pending-aware payment limit, cascade delete of transfer entries, a per-kind account dependents count and a target-existence check, and tests cover each. Remaining risks are that the target map may not cover every accepted entity type, that the payment update and settle paths are unchecked against the new limit, and that the live view may be slow on large tables.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Unmapped entity types are rejected as non-existent | `return targetRepository(repos, entityType)?.exists(entityId) ?? false;` | The map holds only account, entry, invoice, payment and counterparty. If the attachment or note schema accepts any other entity type (statement, transfer, budget and so on), a valid target of that type would now get a 400. The task says the check must hold for every type the two accept. The diff does not show the enums, so this cannot be confirmed from here. The code also does not tie the map to the enums, so a type added later would fail closed. |
| P2 | Payment update path not checked against the pending-total rule | **unanchored** | Only create() was changed to subtract pending amounts. If PATCH /payments/:id can change amountCents or invoiceId while pending, the total of settled and pending payments can still go past the invoice total. Settle also does not recheck. The diff shows no change or test for either path. |
| P2 | Transfer delete bypasses the entries service | `this.deps.repos.entries.delete(entryId);` | The two entries are deleted at repository level, so no entry.deleted audit record or event is written and any listener on entry deletion will not hear about it. The task only requires the transfer delete to be audited as today, so this may be intended, but it should be a deliberate choice. |
| P2 | Live view runs a correlated aggregate for every reconciliation row, including the count | ``SELECT COUNT(*) AS count FROM ${liveSource}${clause}`` | The list count and the page query both compute the entries sum (twice per row, since `liveActual` is repeated for the difference and the status) before filtering. The cost grows with reconciliations times entries per account. It is acceptable at small sizes but should be indexed on (account_id, occurred_at) or noted. |
| nit | Live balance filter must match actualBalance semantics | `e.occurred_at <= reconciliations.as_of` | The SQL string comparison on dates duplicates the logic in `actualBalance`. If occurred_at can hold a time component, an entry on the as_of day compares greater than a plain date. Reads and refresh could then disagree, and the diff does not show whether they share one definition. |
| nit | createTarget throws a TypeError for unsupported types | `return (await creators[entityType]!()).id;` | The non-null assertion on an unknown entityType fails with an opaque error instead of a clear message. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a non-zero difference is 409 invalid_transition with from and to (`const allowed = {"completed":["matched"]}`; test 'refuses to complete a reconciliation whose difference is not zero' asserts details { from: 'open', to: 'completed' })
- met: F1: while not completed, single and list reads show the live actual balance, difference and status for every entry on or before the date, however the entry changed (`liveSource` recomputes `actual_cents`, `difference_cents` and `status` from `entries` and is used by findById, findByIds and list; the test 'follows every entry change' covers create, amount change, date move, account move, delete and transfer, and compares the list row with the single read)
- met: F1: a completed reconciliation is frozen, and update, delete and refresh are 409 invalid_transition (`liveActual`: `CASE WHEN status = 'completed' THEN actual_cents ...`; `this.assertNotCompleted(existing, 'updated' | 'deleted' | 'refreshed')`; setStatus now persists `actual_cents` and `difference_cents` at completion; test 'freezes a completed reconciliation')
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed')
- met: F2: settled plus pending payments never exceed the invoice total; refusal is amount_exceeds_balance with remainingCents and amountCents (`invoice.totalCents - paidCents(...) - pendingCents(...)`; test asserts details { remainingCents: 2000, amountCents: 2500 } with status 422)
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents (total less both) alongside the existing fields (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; updated tests in invoices.test.ts and invoice-lifecycle.test.ts)
- met: F2: a failed or deleted payment frees its amount (`pendingCents` sums only `status = 'pending'`; test 'frees the amount of a failed or deleted payment')
- met: F2: a settled payment cannot be deleted; the refusal is an invalid transition from settled (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`)
- met: F3: deleting a transfer removes its two entries in the same transaction, balances and counts return to before, and the delete is audited (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId); }` inside `transaction`; the audit record is unchanged; test checks balances, 404 on both entries, and audit actions)
- met: F3: deleting an account that other rows point at is 409 has_dependents with per-kind counts under the named keys, zeros omitted, transfers counted on either side (`kinds` array with `from_account_id = ? OR to_account_id = ?` and `if (count > 0) counts[key] = count`; test expects { entries: 2, statements: 1, payments: 1, transfers: 2, recurringRules: 1, reconciliations: 1 })
- met: F3: an account nothing points at is still deleted (test 'reports only the kinds that are not zero and still deletes an unreferenced account' expects 204)
- met: F4: an attachment or note whose target is absent from its entity type's table is a 400 validation error naming entityId; an existing target is accepted; a batch with one dangling target writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', ... }])` in both services; tests for missing targets, an id from another type, accepted targets, and a batch (total stays 0))
- met: Existing tests updated only where they asserted the old behaviour; docs kept in step; tests added for the four findings (README, ERROR_CODES.md and the reconciliation and transfer OpenAPI summaries updated; new test/modules/audit-findings.test.ts; fixtures adjusted so targets exist)

Questions a reviewer would ask:

- Which entity types do the attachment and note schemas accept, and does the targets map cover all of them?
- Can a pending payment's amountCents or invoiceId be changed through PATCH, and is the total rechecked there or on settle?
- Is skipping entry-level audit and events on transfer delete intended?
- Does `actualBalance` use the same date comparison as the live SQL, and is there an index on entries (account_id, occurred_at)?
- Do existing completed reconciliations with a non-zero stored difference need any handling?

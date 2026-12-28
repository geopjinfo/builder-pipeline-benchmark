# Run E-smart-T43-s4

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 4 · manifest 25212c4fc0d984b3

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
| Turns | 18 | record.json turns |
| Wall time (agent) | 14.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 32 / 9123 / 639482 / 42968 | record.json tokens |
| Cost | $1.05 | record.json costUsd (harness transcript) |
| Diff | +420 −49 in 26 files | record.json diff |
| Scope | superset; extra files: logs/tasks/0fe27d26-71af-48c4-935e-5b8610d411b6.md, src/modules/invoices/repository.ts, src/modules/reconciliations/repository.ts; forbidden touched: none; patch size ratio 2.38 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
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
| Cost by model (list price) | claude-sonnet-5-5 1.05 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.24 · module-builder 0.63 | transcript, by parent_tool_use_id |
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

Summary: The change meets all four findings. Reconciliations are read live for uncompleted rows and frozen at completion, pending payments count against the total, transfer deletes remove their entries, account deletes report per-kind dependents, and attachment and note targets are validated, with a dedicated test file covering each. Gaps are minor: documentation is only partly updated, the live-read subquery has a performance cost and leaves stale stored status, and it is unclear whether payment updates can still push the total over the invoice.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Documentation only partly updated | `\| `GET` \| `/invoices/:id/balance` \| Total, paid (settled), pending and outstanding (total less paid and pending) \|  ... (README is the only doc touched)` | The task asks for documentation to follow behaviour. Several new behaviours have no doc change: a transfer delete now deletes entries, an account delete returns has_dependents counts, a settled payment cannot be deleted, a completed reconciliation refuses update and delete and completion needs difference 0, and attachments and notes validate entityId. If an error catalogue or OpenAPI file exists, it is not updated. |
| P2 | Live view wraps the whole reconciliations table in a correlated subquery for list and count | `const liveSource = `(SELECT x.id, ... FROM (SELECT r.*, CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE COALESCE((SELECT SUM(e.amount_cents) FROM entr` | Filters such as `status` and `account_id` apply to the outer query, so a live sum may be computed for every row before filtering. This is acceptable at small scale. It needs an index on entries(account_id, occurred_at) and a check of the query plan. |
| P2 | Stored status of an uncompleted reconciliation is now stale and only the repository read path corrects it | `CASE WHEN x.status = 'completed' THEN 'completed' WHEN x.expected_cents = x.live_actual THEN 'matched' ELSE 'open' END AS status` | The `status`, `actual_cents` and `difference_cents` columns of non-completed rows no longer reflect reality. Any code that reads the table directly (reports, exports, other repositories) would see stale values. The design is workable but should be documented. |
| nit | Stringly-typed condition check in dependents counting | `const params = condition.includes('OR') ? [id, id] : [id];` | Deriving the parameter count from the SQL text is fragile. Put the parameter count in the tuple instead. |
| nit | Task log file added to the repository | `logs/tasks/0fe27d26-71af-48c4-935e-5b8610d411b6.md (new file containing the task prompt)` | A copy of the task prompt is unrelated to the service change and adds noise to the diff. |
| nit | Partly tautological assertion | `assert.deepEqual((await call('GET', `/accounts/${from.id}/balance`)).body, { ...(await call('GET', `/accounts/${from.id}/balance`)).body, balanceCents: 9000, en` | The expected value is built from the same endpoint, so only the two overridden fields are checked. Asserting those two fields directly would be clearer. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; a non-zero difference is refused as invalid transition (409, from/to in details) (transition: `|| (to === 'completed' && existing.differenceCents !== 0)`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, invalid_transition, details {from:'open',to:'completed'})
- met: F1: an uncompleted reconciliation reads live (actual, difference, status) in single reads and lists, for created, changed, moved, deleted and transfer-written entries (liveSource computes `SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of` and is used in findById, findByIds, list and count; test 'follows entries created, moved, changed and deleted, alone and in a list')
- met: F1: a completed reconciliation is frozen, and update, delete and refresh are refused as invalid transition (`CASE WHEN x.status = 'completed' THEN x.difference_cents ...`; setStatus now persists `actual_cents = ?, difference_cents = ?`; `this.assertNotCompleted(existing, 'updated'|'deleted'|'refreshed')`; test 'freezes a completed reconciliation')
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed')
- met: F2: pending payments count against the invoice total; a payment that would exceed it is refused with the catalogue code and details remainingCents and amountCents (`const outstanding = invoice.totalCents - paidCents(...) - pendingCents(...)`; test asserts 422, 'amount_exceeds_balance', details {remainingCents:2000, amountCents:2500})
- met: F2: the invoice balance reports paidCents, pendingCents and outstandingCents (total less both) alongside the existing fields (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; invoices.test.ts deepEqual includes `pendingCents: 0`)
- met: F2: a failed or deleted payment frees its amount; a settled payment cannot be deleted (invalid transition from settled) (pendingCents sums only status='pending'; `if (existing.status === 'settled') throw new InvalidTransitionError('Payment', existing.status, 'deleted')`; tests 'counts pending payments...' and 'frees the amount of a deleted pending payment...')
- met: F3: deleting a transfer removes its two entries in the same operation, and the delete is still audited (inside the existing transaction: `for (const entryId of [existing.debitEntryId, existing.creditEntryId]) ... this.deps.repos.entries.delete(entryId)`; test checks balances, entry counts, 404 on both entries, and audit actions ['transfer.created','transfer.deleted'])
- met: F3: deleting an account that other rows point at is refused with the dependents code and per-kind counts under the named keys (a key only when non-zero; a transfer counts for source or destination) (`referencing` list with `['transfers', 'transfers', 'from_account_id = ? OR to_account_id = ?']` and `if (Number(row?.count ?? 0) > 0) counts[key] = ...`; test asserts has_dependents with {payments:1}, {entries,statements,transfers,reconciliations} and {entries,transfers,recurringRules})
- met: F3: an account nothing points at is still deleted (test 'still deletes an account nothing points at' asserts 204)
- met: F4: creating an attachment or note whose target is missing in its entity-type table is a 400 naming entityId, for every accepted type (`assertEntityExists` with an exhaustive switch (attachments: entry, invoice, payment, counterparty; notes: account, entry, invoice, counterparty) throwing `ValidationError(..., [{ path: 'entityId', ...}])`; test 'refuses a dangling target for every entity type')
- met: F4: an existing target is accepted as today, and a batch with one dangling target writes nothing (tests 'accepts an existing target for every entity type' and 'writes nothing when one row of a batch dangles' (400, and total 0 for both attachments and notes))
- NOT met: Existing tests updated only where they asserted the old behaviour; documentation kept in step; tests added for the four findings (Tests were adapted and test/modules/audit-fixes.test.ts was added. README changes only the balance row and the refresh row. No documentation is touched for transfer delete removing entries, the account dependents refusal, settled-payment delete, reconciliation freeze on update/delete/complete, or attachment/note target validation.)

Questions a reviewer would ask:

- Finding 2 says settled plus pending must never exceed the total. PaymentService.update is not in the diff. Can a pending payment's amountCents or invoiceId be changed through it, and if so does it re-run the remaining check?
- Does createMany for attachments and notes route through create (so assertEntityExists runs inside the batch transaction), or does it have its own path? The new batch test passes, but the diff does not show the mechanism.
- Does the existing actualBalance used by refresh use the same `occurred_at <= as_of` comparison as the new live SQL? If the two differ, a refresh could disagree with a plain read.
- Are there other readers of the reconciliations table, such as reports, exports or webhooks, that now see stale stored status for non-completed rows?
- Are there docs beyond README, such as an OpenAPI file or error catalogue notes, that should describe the new refusals?

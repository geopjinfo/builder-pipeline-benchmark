# Run E-smart-T43-s10

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 10 · manifest 9d732c413b059799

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
| Turns | 14 | record.json turns |
| Wall time (agent) | 8.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 24 / 5456 / 450756 / 40046 | record.json tokens |
| Cost | $0.87 | record.json costUsd (harness transcript) |
| Diff | +401 −43 in 25 files | record.json diff |
| Scope | superset; extra files: logs/tasks/0fe0e03b-c049-4221-af68-0fa90bc3f6fa.md, src/modules/reconciliations/repository.ts; forbidden touched: none; patch size ratio 2.25 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 42 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.87 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.20 · module-builder 0.53 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings in the places the task names, and the new and updated tests assert the specified status codes, error codes and details. The remaining concerns are minor: the per-row subquery cost, entry events not published when a transfer is deleted, and unseen payment-update and entity-type edge cases.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Live reconciliation view runs a correlated SUM per row for both the COUNT and the page query | ``ELSE COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0) END AS live_actual`` | Every list call evaluates the subquery for every reconciliation twice, once in the count and once in the page, with no LIMIT pushed in first. This is correct but scales with reconciliations times entries per account unless entries is indexed on (account_id, occurred_at). The change does not show an index or say one exists. |
| P2 | Transfer delete removes entries through the repository, so no entry-level event is published | ``this.deps.repos.entries.delete(entryId);` next to `this.deps.events.publish('transfer.deleted', 'transfer', id, { id });`` | Anything subscribed to entry deletion, such as webhooks or outbox consumers that mirror entries, will not learn the two entries are gone. The task says to audit the delete 'as today', so this is not a violation. It is still a visible behavioural gap versus deleting entries through their own service. |
| P2 | Stored status and actual of non-completed reconciliations is now stale, and only the repository read paths use the live view | ``const liveSource = \`(SELECT id, account_id, ... CASE WHEN status = 'completed' THEN 'completed' WHEN expected_cents = live_actual THEN 'matched' ELSE 'open' E` | Any code that queries the `reconciliations` table directly (reports, counts by status, exports) would still see stale values. The diff does not show whether such code exists. |
| nit | Dependent counts use a string-sniffing parameter hack | ``const params = condition.includes(' OR ') ? [id, id] : [id];`` | The parameter count is derived from the SQL text. Declaring the params per entry would be clearer and safer. |
| nit | Identical target-existence map duplicated in two services | ``const targets: Record<string, { findById(id: string): unknown }> = { account: repos.accounts, entry: repos.entries, invoice: repos.invoices, payment: repos.pay` | The same map appears in the notes and attachments services. If either module later accepts another entity type, the two can drift. An unlisted type is rejected as 'does not exist' rather than caught at compile time. |
| nit | README delete row is overloaded | ``Delete (409 `has_dependents` when referenced; an account counts `entries`, ... notes and attachments need an existing `entityId`, else 400)`` | Unrelated behaviours are packed into the generic DELETE row of a table that describes every resource. Per-module notes would read better. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; otherwise 409 invalid transition with from/to details (`if (to === 'completed' && existing.status !== 'matched') { throw new InvalidTransitionError('Reconciliation', existing.status, to); }`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, `invalid_transition` and details `{ from: 'open', to: 'completed' }`)
- met: F1: while not completed, single reads and lists show live actual, difference and status for entries dated on or before the date (create, change, move date, move account, delete, transfer) (`liveSource` view: `CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0) END AS live_actual`, used by findById, findByIds and list; test 'shows live numbers on every read while not completed' covers each case)
- met: F1: a completed reconciliation is frozen, and update, delete and refresh are refused as invalid transitions (`this.assertNotCompleted(existing, 'updated')`, `'deleted'`, `'refreshed'`; setStatus now persists `actual_cents = ?, difference_cents = ?` at completion; test 'freezes a completed reconciliation...')
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (Test asserts PATCH 200, refresh 200 and DELETE 204 on a live reconciliation)
- met: F2: settled plus pending payments never exceed the invoice total; refusal uses the catalogue code with remainingCents and amount asked (`const outstanding = invoice.totalCents - ...paidCents(invoice.id) - this.deps.repos.payments.sumForInvoice(invoice.id, 'pending');` followed by `throw new AmountExceedsBalanceError(outstanding, input.amountCents)`; test asserts 422, `amount_exceeds_balance` and details `{ remainingCents: 2000, amountCents: 2500 }`)
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents (total less both) alongside existing fields (`pendingCents`, `outstandingCents: invoice.totalCents - paidCents - pendingCents`; updated invoices.test deepEqual)
- met: F2: failed or deleted payment frees its amount; settled payment cannot be deleted (invalid transition from settled) (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`; tests cover fail, delete of pending, and delete of settled with details `{ from: 'settled', to: 'deleted' }`)
- met: F3: deleting a transfer removes its two entries in the same operation; audit as today (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId); }` inside the transaction, before the unchanged `transfer.deleted` audit record; test checks entryCount 0, balance 0, entries 404 and the audit row)
- met: F3: deleting a referenced account is refused with the dependents code and per-kind counts under the named keys, omitting zero counts; transfers count from either side; an unreferenced account still deletes (`referencing` loop with `'from_account_id = ? OR to_account_id = ?'` and `if (Number(row?.count ?? 0) > 0) counts[key] = ...`; test asserts details `{ entries: 2, statements: 1, payments: 1, transfers: 1, recurringRules: 1, reconciliations: 1 }` and a 204 for an unreferenced account)
- met: F4: attachments and notes with a non-existent target are a 400 naming entityId, per entity type; existing targets accepted; a batch with one dangling target writes nothing (`throw new ValidationError('Invalid note', [{ path: 'entityId', message: ... }])` after a lookup in the per-type `targets` map; tests cover each type, a cross-type id, and batches whose totals stay at 1)
- met: Existing tests updated only where they asserted old behaviour; docs in step; new tests added (Test edits supply real targets, raise invoice totals, and change `outstandingCents` 4000 to 0 and the second 5000 payment to 422; README updated; new test/modules/ledger-audit.test.ts)

Questions a reviewer would ask:

- Can a payment's amountCents or invoiceId be changed through PATCH? If so, is the pending-plus-settled cap re-checked there? The diff only guards create.
- Do the notes and attachments schemas accept exactly the five entity types in the `targets` map? Any other accepted type would now always be refused with 'does not exist'.
- Is `expected_cents - live_actual` the same sign convention that `setActual` and the original create path use for `difference_cents`?
- Is `entries.occurred_at` always a plain date? The `<= r.as_of` string comparison would exclude timestamped values on the as-of day. Does the existing `actualBalance` compare the same way?
- Is there an index on entries(account_id, occurred_at)?
- Does batch creation for notes and attachments run inside one outer transaction around `create`? The diff does not show `createMany`, and the all-or-nothing result is inferred from the tests.

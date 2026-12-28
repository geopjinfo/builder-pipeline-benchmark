# Run E-smart-T43-s7

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 7 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 444/444 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 24 | record.json turns |
| Wall time (agent) | 11.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 44 / 7639 / 1003495 / 47947 | record.json tokens |
| Cost | $1.05 | record.json costUsd (harness transcript) |
| Diff | +444 −39 in 29 files | record.json diff |
| Scope | superset; extra files: logs/tasks/3bcbe596-b97f-40eb-a611-0180fd4644be.md, src/modules/invoices/repository.ts, src/modules/reconciliations/repository.ts; forbidden touched: none; patch size ratio 2.45 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 55 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.05 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.34 · module-builder 0.61 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: the read-time reconciliation view with frozen completed rows and a matched-only transition, pending-aware payment caps and balance, transfer delete removing its entries plus per-kind account dependents, and entity-existence checks for attachments and notes. The remaining risks are paths the diff does not show (payment update, batch payments, other direct readers of the reconciliations table, date formats and indexing for the live sum), and the added tests are thorough apart from two batch tests that now fail for a second reason.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Stored status and difference of non-completed reconciliations are now stale, and only the repository reads go through the live view | `const source = `(SELECT id, account_id, ... CASE WHEN status = 'completed' THEN difference_cents ELSE expected_cents - actual_cents END AS difference_cents, ...` | The live values exist only in this read-time view; the table columns for open and matched rows are never kept in step with entries. Any other code that queries the `reconciliations` table directly (reports, stats, events, CSV, dashboards) would still show stale actual, difference and status. The diff does not show whether such readers exist. |
| P2 | Correlated SUM per reconciliation on every read and count, with a string comparison of dates | `SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of` | `list` runs this subquery for every row twice (COUNT and page) because the status filter is applied over the view, so cost grows with reconciliations times entries unless `entries(account_id, occurred_at)` is indexed. `<=` on `occurred_at` against a date-only `as_of` is correct only if both columns share the same date-only format. A timestamped `occurred_at` on the as_of day would be excluded. The diff does not show either the index or the column format. |
| P2 | Existing 'writes nothing when one row is invalid' batch tests no longer isolate the invalid row | `const bad = await ctx.app.inject({ method: 'POST', url: '/notes/batch', headers: ctx.headers, payload: [sampleNote(), { bogus: true }] });` | `sampleNote()` and `sampleAttachment()` default to an `entityId` that no longer exists. The batch now fails because of the dangling first row as well as the bogus second row, so the zero-rows assertion can pass for the wrong reason. The new dangling-targets test covers atomicity, but these tests should use a valid first row. |
| nit | Copy of the task prompt committed into the repository | `logs/tasks/3bcbe596-b97f-40eb-a611-0180fd4644be.md (new file: "Use the build-module-pipeline skill installed in this repository for this task. Human: none")` | A run artifact, not part of the change, and it adds noise to the diff. |
| nit | Existence lookup duplicated across the two services, with the check outside the transaction | `const tables = { entry: 'entries', invoice: 'invoices', payment: 'payments', counterparty: 'counterparties' } as const;` | The same pattern is copied into the notes service, and `assertEntityExists` runs before `transaction(...)`. This is harmless with a synchronous SQLite driver, but a shared helper would be tidier. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a non-zero difference is refused as 409 invalid_transition with from/to in details (`const allowed = {"completed":["matched"]}`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, `invalid_transition` and details `{ from: 'open', to: 'completed' }`)
- met: F1: while not completed, get and list show the live actual balance, difference and status for all entries of the account dated on or before as_of (created, changed, moved by date or account, deleted, transfer-written) (Read-time `source` view: `COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0)`, with findById, findMany and list all reading `FROM ${source}`; tests 'follows created, changed, moved and deleted entries in get and list' and 'follows entries written by a transfer')
- met: F1: a completed reconciliation is frozen, and update, delete and refresh of it are refused as invalid transitions (`CASE WHEN status = 'completed' THEN actual_cents`; setStatus now persists `actual_cents = ?, difference_cents = ?`; `this.assertNotCompleted(existing, 'updated')` and `'deleted'`; test 'freezes a completed reconciliation' covers PATCH, DELETE and refresh (the refresh guard itself is not in the diff))
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed')
- met: F2: settled plus pending never exceed the invoice total; a refused payment returns the amount-exceeds code with remainingCents and the amount asked for (`const remaining = invoice.totalCents - paidCents(...) - pendingCents(...)`; `throw new AmountExceedsBalanceError(remaining, input.amountCents)`; test asserts details `{ remainingCents: 400, amountCents: 500 }`)
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents (total less both) alongside the existing fields (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; invoices.test deepEqual includes `pendingCents: 0`)
- met: F2: a failed or deleted payment frees its amount (pending sum is `WHERE ... status = 'pending'`; test 'frees the amount when a payment fails or is deleted')
- met: F2: a settled payment cannot be deleted and is refused as an invalid transition from settled (`throw new InvalidTransitionError('Payment', existing.status, 'deleted')`; test asserts 409 and `details.from === 'settled'`)
- met: F3: deleting a transfer removes its two entries in the same operation, so balances and counts return to what they were, and the delete is still audited (`this.deps.repos.entries.delete(entryId)` loop inside the `transaction(...)` block before `audit.record`; test checks balances `[5000, 1, 0, 0]`, 404 on both entries and the `transfer.deleted` audit row)
- met: F3: deleting an account that rows point at is refused with has_dependents and per-kind counts under the six named keys, omitted when zero, with transfers counted as source or destination; an unreferenced account is still deleted (`SELECT COUNT(*) AS count FROM transfers WHERE from_account_id = ? OR to_account_id = ?`, `if (... > 0) counts[key] = ...`; tests assert `{ entries: 2, statements: 1, payments: 1, transfers: 2, recurringRules: 1, reconciliations: 1 }`, `{ statements: 1 }` and 204 for a free account)
- met: F4: attachments and notes with a non-existent target in the table of their own entity type are a 400 validation error naming entityId, for every entity type each accepts; existing targets are accepted; a batch with one dangling target writes nothing (`assertEntityExists` with per-type table maps and `{ path: 'entityId', ... }`; tests 'refuses ... for every entity type', 'looks the target up in the table of its own entity type', 'accepts targets that exist', 'writes nothing when one row of a batch dangles')
- met: Existing tests updated only where they asserted the old behaviour, documentation kept in step, tests added for the four findings (README balance row and a new paragraph; new files reconciliations-live, payments-pending, ledger-deletes and dangling-targets; edited tests change only amounts, targets and the `outstandingCents` value)

Questions a reviewer would ask:

- Where is the refresh guard? The diff adds `assertNotCompleted` only to update and delete, yet the test expects 409 on `/refresh` of a completed reconciliation. Does refresh route through update, or is the guard elsewhere?
- Can a pending payment's `amountCents` or `invoiceId` be changed through the payments update route? If so, the settled-plus-pending cap can be bypassed after creation, and the diff adds no check there.
- Does payments batch creation call the same cap check per row inside one transaction? Two rows in one batch could otherwise together exceed the invoice total.
- Do reports, stats or event consumers read the `reconciliations` table directly? If so they will show stale status and difference for open and matched rows.
- Is `entries.occurred_at` always a date-only string in the same format as `reconciliations.as_of`, and is there an index on `entries(account_id, occurred_at)`?
- Are there entry statuses (voided, soft-deleted) that should be excluded from the live actual balance? The view sums every entry row.

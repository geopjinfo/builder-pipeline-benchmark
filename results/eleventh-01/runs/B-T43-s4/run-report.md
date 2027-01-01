# Run B-T43-s4

Arm B (plain) · task T43 (integrity-audit) · seed 4 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 443/443 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 34 | record.json turns |
| Wall time (agent) | 9.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 64 / 26608 / 2482608 / 105949 | record.json tokens |
| Cost | $0.94 | record.json costUsd (harness transcript) |
| Diff | +374 −67 in 31 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, src/modules/accounts/openapi.ts, src/modules/accounts/service.ts, src/modules/invoices/repository.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts, src/modules/transfers/openapi.ts; forbidden touched: none; patch size ratio 2.24 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 16 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 15 tests); test/modules/payments.test.ts (16 to 18 tests); test/modules/reconciliations.test.ts (12 to 17 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 33 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.94 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.77 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/accounts.test.ts; test/modules/transfers.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close audit findings: live reconciliations, pending payment cap, transfer and account deletes, dangling note and attachment targets | record.json agentCommits |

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

Summary: The change meets all four findings' stated behaviours with sensible designs: a live SQL view that freezes at completion, a pending-aware cap checked inside the transaction, cascading transfer entry deletion, and typed target-existence checks, with good tests. Remaining concerns are a possibly uncapped payment update path, the cost and duplication of the live reconciliation query, checks that sit outside the write transaction, and incomplete OpenAPI updates.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Payment amount can probably still be raised past the invoice total through update | **unanchored** | The cap is enforced only in `create` (`committedCents`). The diff does not touch the payment update path, and an update test exists ('rejects an empty update'). If PATCH can change `amountCents` or `invoiceId` of a pending payment, settled plus pending can exceed the total again. I could not see the update schema, so this is unverified. |
| P2 | Live reconciliation view repeats a correlated subquery over entries several times per row and for every list and count | ``const liveActual = `CASE WHEN r.status = 'completed' THEN r.actual_cents\n ELSE COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.acco` | `liveActual` is interpolated three times in `liveSource` (actual, difference, status), and `list` runs it for both the COUNT and the page query. SQLite is not guaranteed to evaluate it once per row. The cost grows with reconciliations times entries, and CONVENTIONS has a read query budget section. A JOIN to a grouped subquery or a single CTE would be cheaper. |
| P2 | The live balance rule is duplicated in SQL instead of reused | ``e.account_id = r.account_id AND e.occurred_at <= r.as_of`` | `actualBalance(accountId, asOf)` still exists and is used by `refresh`, so two places now define 'balance at a date'. If one changes (for example a date vs datetime comparison on `occurred_at`) they drift apart. Refresh also still writes stored values that non-completed reads ignore. |
| P2 | Target existence check runs outside the write transaction | ``this.assertTargetExists(input.entityType, input.entityId);\n\n return transaction(this.deps.db, () => {`` | CONVENTIONS says checks that decide whether a write may happen run in the same transaction as the write. The same pattern is in notes. A target deleted between the check and the insert would leave a dangling row, so the check is not atomic with the write. The payments change correctly moved its check inside. |
| P2 | API docs for the changed responses are not visibly updated | **unanchored** | The invoice balance gains `pendingCents`, payment delete gains a 409, payment create has new remaining semantics, reconciliation update/delete/refresh gain 409, and notes/attachments gain a 400 on entityId. The diff changes OpenAPI only for the accounts tag, the transfers tag and the reconciliation-complete summary. The task asked to keep documentation in step. |
| nit | Bind-parameter count derived by splitting the SQL string | ``clause.split('?').slice(1).map(() => id)`` | This is correct today but fragile and hard to read. An explicit params array per source would be clearer. |
| nit | Validation-error sentence appended to the has_dependents bullet | ``- Deleting a row other rows point at is `has_dependents` (409) with the counts in `details`. A note or attachment whose `entityId` names no row ...`` | It is a different rule and belongs in its own bullet. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a non-zero difference is refused as invalid_transition 409 with from/to (`const allowed = {"completed":["matched"]}`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, invalid_transition, details { from: 'open', to: 'completed' }. `existing` comes from the live view, so status is current.)
- met: F1: while not completed, every read (single or list) shows live actual, difference and status for all entries of the account dated on or before as_of, however the entry changed (`findById`, `findByIds` and `list` now select `FROM ${liveSource}`; `liveActual` = `COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0)`. Tests 'follows entries created, moved and deleted without a refresh' and 'follows the entries a transfer writes'.)
- met: F1: a completed reconciliation is frozen and update, delete and refresh are refused as invalid transitions (`getOpen(id, 'updated'|'deleted'|'refreshed')`; `CASE WHEN r.status = 'completed' THEN r.actual_cents`; completion now persists `actual_cents = ?, difference_cents = ?`; test 'freezes a completed reconciliation and refuses to change it'.)
- met: F1: a non-completed reconciliation can still be updated, refreshed and deleted (Test 'still updates and deletes a reconciliation that is not completed'; `refresh` uses `getOpen` and only refuses completed ones.)
- met: F2: settled plus pending payments never exceed the invoice total; refused with the catalogue code and remainingCents / amountCents details (`const remaining = invoice.totalCents - this.deps.repos.invoices.committedCents(invoice.id); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents);` inside `transaction`; test asserts `{ remainingCents: 2000, amountCents: 2500 }`.)
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents (total less both) alongside existing fields (`pendingCents,
 outstandingCents: invoice.totalCents - paidCents - pendingCents`; updated invoices.test deepEqual.)
- met: F2: a failed or deleted payment frees its amount (`pendingCents` sums only `status = 'pending'`; test fails the first payment and deletes the second, then checks outstanding 3000 and 5000.)
- met: F2: deleting a settled payment is refused as an invalid transition from settled (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`; test asserts 409 and details { from: 'settled', to: 'deleted' }.)
- met: F3: deleting a transfer removes its two entries in the same operation; the delete is still audited (Inside the same `transaction`: `for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId); }`, followed by the unchanged audit.record. Test checks balances, entryCount, a 404 on the entry and the audit actions.)
- met: F3: deleting an account that other rows point at is has_dependents 409 with counts under entries, statements, payments, transfers, recurringRules, reconciliations; zero counts omitted; transfers count source or destination (`dependentSources` includes `['transfers', 'transfers', 'from_account_id = ? OR to_account_id = ?']`; `if (count > 0) counts[key] = count;`. Tests cover the destination side and the source side, and the unreferenced account is deleted (204).)
- met: F4: creating a note or attachment whose target does not exist is a 400 validation error naming entityId, for every accepted entity type (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', message: ... }])`; the `targetRepositories` maps are typed over the schema's entity-type unions. Tests loop over every type for both modules.)
- met: F4: an existing target is accepted; a batch with one dangling target writes nothing (Tests 'accepts a target that exists for every entity type' and 'writes nothing from a batch with one dangling target' (total 0 afterwards).)
- met: Existing tests that asserted the old behaviour are updated; others keep passing (Hidden tests 17/17 and 0 regressions; fixtures were adjusted (createTarget, invoice totals 5000, reconciliation entries before complete); the overpay test now expects 422 while pending.)
- NOT met: Documentation kept in step with behaviour (README, ARCHITECTURE, CONVENTIONS and the accounts, transfers and reconciliation-complete OpenAPI text were updated. No invoices/payments/notes/attachments OpenAPI changes appear in the diff, so the balance schema's pendingCents and the new 409/400 responses may be undocumented.)
- met: Add tests for the four findings (New tests in reconciliations, payments, accounts, transfers, notes and attachments.)

Questions a reviewer would ask:

- Can a pending payment's amountCents or invoiceId be changed by PATCH, and if so is the cap enforced there?
- Does the batch payment path go through `create` inside one transaction, so two payments in one batch cannot together exceed the total?
- Is `entries.occurred_at` always stored in the same format as `reconciliations.as_of`, so `<=` matches `actualBalance`?
- Why was `actualBalance` left in place with `refresh` still writing stored values that are no longer read for non-completed reconciliations?
- Were the invoices, payments, notes, attachments and reconciliation OpenAPI fragments reviewed, and does an OpenAPI test cover the balance shape?

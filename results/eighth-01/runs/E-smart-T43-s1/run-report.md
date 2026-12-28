# Run E-smart-T43-s1

Arm E-smart (builder-pipeline-smart) · task T43 (integrity-audit) · seed 1 · manifest 9d732c413b059799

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
| Turns | 21 | record.json turns |
| Wall time (agent) | 11.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 38 / 8557 / 786763 / 47607 | record.json tokens |
| Cost | $1.06 | record.json costUsd (harness transcript) |
| Diff | +360 −43 in 24 files | record.json diff |
| Scope | superset; extra files: logs/tasks/7a44fbc3-7739-4185-8553-bde1a06eb307.md, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts; forbidden touched: none; patch size ratio 2.05 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 56 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches entries, payments, reconciliations, statements, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.06 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.29 · module-builder 0.58 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/ledger-audit-fixes.md | grader.json scope.artefactFiles |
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

Summary: The change implements all four findings with a live reconciliation view, an in-transaction payment cap, transfer-entry cascade, a six-kind dependents check and target-existence validation, and covers them with a dedicated test file. Remaining risks are the unchecked entity-type lookup map, the cap enforced only on payment create, unconfirmed refresh-on-completed and batch paths, and incomplete OpenAPI and client documentation.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Target lookup map silently rejects any entity type it does not list | `const repository = { account: repos.accounts, entry: repos.entries, invoice: repos.invoices, counterparty: repos.counterparties, payment: repos.payments } as Re` | The `as Record<string, ...>` cast removes exhaustiveness checking. If the entityType enum of attachments or notes accepts a type not in this map (the tests suggest the two enums differ), a valid existing target is rejected as 'does not exist'. That breaks the 'accepted as today' requirement, and the typecheck cannot catch it. The same block is copy-pasted into both services. |
| P1 | Over-commit guard exists only on payment create | `const remaining = invoice.totalCents - this.deps.repos.payments.sumForInvoice(invoice.id, 'settled') - this.deps.repos.payments.sumForInvoice(invoice.id, 'pendi` | The invariant 'settled and pending never exceed the total' is enforced only in create. The diff does not touch payment update or any status change that could raise a payment's amount or move it to another invoice. If PATCH allows `amountCents` or `invoiceId`, the same over-commitment is still reachable. This needs confirming. |
| P2 | Documentation not fully in step | **unanchored** | README and one OpenAPI summary were updated. Nothing in the diff updates the invoice-balance response schema for `pendingCents`, the 409 responses for payment delete and for reconciliation update, delete and refresh, the account-delete dependents details, or the 400 on attachment and note create. Client and CLI types are also untouched. |
| P2 | Live reconciliation view runs a correlated SUM per row on every read, including COUNT | `COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0) END AS live_actual` | The list and its count both evaluate the subquery for every reconciliation before filtering. It is correct, but cost grows with reconciliations times entries unless an index on (account_id, occurred_at) exists; the diff adds none. |
| P2 | Stored actual/difference/status columns of open reconciliations are now stale and silently ignored | `CASE WHEN status = 'completed' THEN 'completed' WHEN expected_cents = live_actual THEN 'matched' ELSE 'open' END AS status` | Any code or report that reads the `reconciliations` table directly instead of through the repository will see outdated numbers. The view is correct for the repository, but the divergence is not recorded anywhere except one comment. |
| nit | Task log committed into the repository | `+++ b/logs/tasks/7a44fbc3-7739-4185-8553-bde1a06eb307.md` | A copy of the task prompt was added under `logs/`. It is not part of the fix. |
| nit | Global fixture change | `-    totalCents: 2500,
+    totalCents: 10000,` | Changing the default invoice total for every test hides how many tests depended on the old value and weakens them as regression checks. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; a non-zero difference gives 409 invalid_transition with from/to details (`const allowed = {"completed":["matched"]}`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, `invalid_transition` and details `{ from: 'open', to: 'completed' }`. `transition` reads through the live view, so the status it checks is the current one.)
- met: F1: while not completed, single reads and lists show the live actual, difference and status for every entry of the account on or before its date (`liveSource` computes `COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0)` and is used in `findById`, `findByIds`, `list` and the count. Test 'follows every entry write while it is not completed, alone and in a list' covers create, move date, move account, delete and transfer. Whether `occurred_at <= as_of` is correct when `occurred_at` carries a time part is not visible in the diff.)
- met: F1: a completed reconciliation is frozen (`CASE WHEN r.status = 'completed' THEN r.actual_cents`; the complete transition now writes `actual_cents = ?, difference_cents = ?`; test 'freezes a completed reconciliation'.)
- met: F1: update, delete and refresh of a completed reconciliation are 409 invalid transition (The service guards `update` and `delete` with `throw new InvalidTransitionError('Reconciliation', existing.status, 'updated'|'deleted')`. No guard on refresh appears in the diff; the freeze test asserts 409 for refresh and the hidden tests pass, so that refusal must come from existing code that is not shown.)
- met: F1: a reconciliation that is not completed can still be updated, refreshed and deleted (Test asserts PATCH 200, refresh 200 and DELETE 204 on a non-completed reconciliation.)
- met: F2: settled plus pending never exceed the invoice total; refusal uses the amount-exceeds code with remainingCents and the amount asked for (`const remaining = invoice.totalCents - sumForInvoice(...,'settled') - sumForInvoice(...,'pending'); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents)`, now inside the transaction. Test asserts `{ remainingCents: 2000, amountCents: 2500 }`.)
- met: F2: balance reports paidCents, pendingCents and outstandingCents (total less both) alongside existing fields (`pendingCents,
 outstandingCents: invoice.totalCents - paidCents - pendingCents`; the invoices test uses deepEqual on the full shape.)
- met: F2: a payment that fails or is deleted frees its amount (Only the pending sum is counted; test calls `/payments/:id/fail`, then DELETE, and checks that outstandingCents returns to 5000.)
- met: F2: a settled payment cannot be deleted (409 invalid transition from settled) (`if (existing.status === 'settled') throw new InvalidTransitionError('Payment', existing.status, 'deleted')`; test checks `details.from === 'settled'`.)
- met: F3: deleting a transfer removes its two entries in the same transaction, and it is still audited (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId) }` inside the existing `transaction`, before `audit.record({... 'transfer.deleted'})`. Test checks balances, entry counts, 404 on both entries and the audit row.)
- met: F3: deleting an account with dependents is refused with the dependents code and per-kind counts under the six named keys, omitting zero counts, with transfers counted on either side (`dependents()` builds `entries, statements, payments, transfers (from_account_id = ? OR to_account_id = ?), recurringRules, reconciliations` and sets a key only `if (count > 0)`. Test asserts the full six-key object and `{ entries: 2, transfers: 1 }` for the source account. An account with no dependents still deletes (204).)
- met: F4: a dangling entityId on an attachment or note is 400 with details naming entityId, for every entity type the two accept (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', message: ... }])`. The test loops over entry, invoice, payment and counterparty for attachments, and account, entry, invoice and counterparty for notes. Types outside the lookup map are not covered; see findings.)
- met: F4: an existing target is accepted as today; a batch with one dangling target writes nothing (Tests 'accepts an existing target...' and 'writes nothing in a batch with one dangling target' (total stays 0 for notes and attachments). The diff does not show how `createMany` reaches `assertTargetExists`.)
- NOT met: Existing tests updated only where they asserted old behaviour; docs kept in step; tests added for the four findings (New file `test/modules/ledger-audit-fixes.test.ts` covers all four findings. README and the reconciliation complete summary were updated. Only the README and the `/reconciliations/{id}/complete` summary were updated, and no OpenAPI changes for the new `pendingCents` field or the new 409/400 responses appear in the diff. `sampleInvoice` totalCents was changed globally from 2500 to 10000.)

Questions a reviewer would ask:

- How does refresh of a completed reconciliation reach a 409? No guard appears in the diff. Is this in existing code, and does it hold for both the single and any bulk refresh paths?
- Can a payment's `amountCents` or `invoiceId` be changed by PATCH, and if so where is the total enforced?
- Which entity types do the attachment and note schemas accept? Is each one in the lookup map, and why is a missing type treated as a validation error rather than a compile error?
- How does `createMany` reach `assertTargetExists`? Is the check inside the batch transaction, or does the all-or-nothing behaviour rely on the check running before any write?
- Are `entries.occurred_at` and `reconciliations.as_of` always the same date-only string format? If entries can carry a time part, the string comparison `<=` would exclude entries on the as-of date itself.
- Why was the `sampleInvoice` total changed globally instead of per test?
- Should the OpenAPI schemas and client types gain `pendingCents` and the new error responses?

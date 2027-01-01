# Run E-T43-s2

Arm E (builder-pipeline) · task T43 (integrity-audit) · seed 2 · manifest 0b36449c0faae4f5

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
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 30 | record.json turns |
| Wall time (agent) | 6.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 58 / 21716 / 2456484 / 107080 | record.json tokens |
| Cost | $0.89 | record.json costUsd (harness transcript) |
| Diff | +395 −50 in 25 files | record.json diff |
| Scope | superset; extra files: docs/ERROR_CODES.md, src/modules/invoices/repository.ts, src/modules/reconciliations/repository.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.26 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 28 | record.json toolCalls |
| Track reported | Track: FIX — a bounded remediation of four audit findings, done directly rather than through the multi-seat pipeline. | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.89 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.77 | transcript, by parent_tool_use_id |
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

Summary: The change meets all four findings: the reconciliation reads are live through a view, completion and freezing are enforced, the payment cap counts pending payments, transfer delete removes its entries, account delete reports per-kind counts, and attachment and note targets are validated. It is backed by thorough new tests and updated docs. The one gap I cannot verify from the diff is the refusal of refresh on a completed reconciliation, and the duplicated target map and the unguarded payment amount edit are minor risks.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Refusal of refresh on a completed reconciliation is not visible in the change | **unanchored** | The task requires refresh of a completed reconciliation to be refused. The test expects 409 with `to: 'refreshed'`. The diff touches only update, delete and transition in the service, and adds `assertNotCompleted(existing, 'updated')` and `'deleted'`. The hidden suite passed, so the guard may already exist in unchanged code. If it does not, the new test cannot pass. The reviewer cannot confirm the guard from this diff. |
| P2 | Target-table map is duplicated and applied to all types for both services | ``const tables: Record<string, { findById(id: string): unknown }> = {
      account: repos.accounts,
      entry: repos.entries,
      invoice: repos.invoices,
 ` | The same map is copied into the attachments and notes services. Any entityType the schema accepts but the map lacks is rejected as a dangling target even if the row exists. The tests loop over only four types per entity, so a type missing from the map would go unnoticed. A shared helper keyed off the schema enum would keep the two in step. |
| P2 | Payment amount edits are not rechecked against the pending total | **unanchored** | The cap is enforced only on create: `if (input.amountCents > outstanding)`. If PATCH /payments can change `amountCents` or `invoiceId` on a pending payment, the books can still be pushed above the invoice total. The diff neither guards this nor shows that the update path forbids it. |
| P2 | Live view adds a correlated aggregate to every reconciliation read and list count | ``COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0)`` | This is correct, and it is the only way to meet the 'every read follows the ledger' requirement without write hooks. It runs once per reconciliation row, including the COUNT(*) query. It is fine at small scale. It depends on an entries index on (account_id, occurred_at), which the diff does not add or check. |
| nit | Transfers count selected by comparing the key string | ``const params = key === 'transfers' ? [id, id] : [id];`` | Coupling parameter count to a label is brittle. Carrying the params in the tuple would be cleaner. |
| nit | Redundant difference check in transition | ``\|\| (to === 'completed' && existing.differenceCents !== 0)`` | A matched status already means the difference is zero, because status comes from the same view. The extra guard does no harm but is dead code. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; a non-zero difference gives 409 invalid_transition with from and to (`const allowed = {"completed":["matched"]}` and `|| (to === 'completed' && existing.differenceCents !== 0)`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, invalid_transition and `{ from: 'open', to: 'completed' }`)
- met: F1: reads of a non-completed reconciliation (single and list) follow every entry dated on or before its date, whether created, changed, moved, deleted or written by a transfer (liveView: `COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0)`, used by `findById`, `findByIds` and `list`; test 'follows entries created, changed, moved, deleted and written by transfers' checks the single read against the list read)
- met: F1: a completed reconciliation is frozen, and update, delete and refresh of it are refused as invalid transitions (liveView `CASE WHEN r.status = 'completed' THEN r.actual_cents`; `this.assertNotCompleted(existing, 'updated')` and `'deleted'`; refresh is not visible in the diff (see findings); test 'freezes a completed reconciliation' asserts all three)
- met: F1: a non-completed reconciliation can still be updated, refreshed and deleted (test 'still updates and deletes a reconciliation that is not completed'; the existing refresh code is untouched, and the new test calls refresh at the end of the entries test)
- met: F2: settled and pending payments together never exceed the total; a refused payment returns amount_exceeds_balance with remainingCents and amountCents (`invoice.totalCents - paidCents(invoice.id) - pendingCents(invoice.id)`; test asserts 422 and `{ remainingCents: 400, amountCents: 500 }`)
- met: F2: the invoice balance reports paidCents, pendingCents and outstandingCents (total less both) (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; the balance deepEqual in audit-findings.test.ts)
- met: F2: a failed or deleted payment frees its amount (`pendingCents` sums only `status = 'pending'`; tests fail a payment then re-create it, and delete a pending payment then check outstandingCents is 1000)
- met: F2: a settled payment cannot be deleted (invalid transition from settled) (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`)
- met: F3: deleting a transfer removes its two entries in the same transaction and keeps the audit record (`this.deps.repos.entries.delete(entryId)` inside the existing `transaction(...)` before `audit.record(... 'transfer.deleted' ...)`; test compares balances and entry counts and expects 404 on both entries)
- met: F3: deleting an account with referencing rows gives has_dependents with per-kind counts under the named keys, omitting zeros, counting transfers on either side (`others` array with `transfers ... WHERE from_account_id = ? OR to_account_id = ?` and `if (count > 0) counts[key] = count`; test expects `{ entries: 2, statements: 1, payments: 1, transfers: 2, recurringRules: 1, reconciliations: 1 }`)
- met: F3: an account nothing points at is still deleted (test 'omits zero counts and still deletes an unreferenced account' expects 204)
- met: F4: an attachment or note whose target is missing in its entity type's table gets 400 naming entityId, for every type accepted; an existing target is accepted; a batch with one dangling target writes nothing (`assertTargetExists` throws `ValidationError(..., [{ path: 'entityId', ... }])`; tests loop over every type for both attachments and notes, check a wrong-table id, and check the batch writes nothing)
- met: Existing tests are kept or updated only where they asserted the old behaviour; documentation is kept in step; tests are added (Edits to test/modules/payments.test.ts and the other updated tests set valid targets or amounts. README.md and docs/ERROR_CODES.md are updated, and test/modules/audit-findings.test.ts is new.)

Questions a reviewer would ask:

- Where is the refusal of refresh on a completed reconciliation implemented? The diff shows no change to the refresh path, yet the new test expects `to: 'refreshed'`.
- Can PATCH /payments change amountCents or invoiceId on a pending payment? If so, is the invoice cap rechecked?
- Is the set of entity types in the `tables` map exactly the set the attachment and note schemas accept?
- docs/ERROR_CODES.md lists invalid_transition details as `{ resource, from, to }`, but the tests assert `{ from, to }`. Which is correct?
- Does `entries.delete` called directly from the transfer service skip any audit, event or tag clean-up that the entry service performs?

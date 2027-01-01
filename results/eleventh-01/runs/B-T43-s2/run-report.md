# Run B-T43-s2

Arm B (plain) · task T43 (integrity-audit) · seed 2 · manifest db8ea492df448594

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
| Turns | 37 | record.json turns |
| Wall time (agent) | 9.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 72 / 25378 / 2669685 / 98130 | record.json tokens |
| Cost | $0.91 | record.json costUsd (harness transcript) |
| Diff | +406 −57 in 28 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/modules/entity-target.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.35 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 36 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.91 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.79 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close ledger audit findings: live reconciliations, pending payment cap, transfer and account deletes, target checks | record.json agentCommits |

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

Summary: The change closes all four findings with a live SQL view for open reconciliations, an in-transaction pending-plus-settled check, transfer-entry cascade with per-kind account dependents, and a shared target-existence check. Each is backed by targeted tests and doc edits. The remaining gaps are an unverified payment-update path, OpenAPI and client contracts left unchanged for the new fields and errors, and a repeated correlated subquery in the reconciliation view.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Payment and invoice-balance contract changes are not reflected in the OpenAPI docs or client types | **unanchored** | Only `src/modules/reconciliations/openapi.ts` was touched. The invoice balance response gains `pendingCents`, payment delete gains a 409 and account delete gains has_dependents details, but no openapi.ts or client type for invoices, payments or accounts changed. If those schemas enumerate the balance fields, the published contract is out of step with the behaviour. The task asked to keep documentation in step. |
| P2 | Live reconciliation view recomputes the correlated SUM several times per row and runs it for count queries too | ``const live = `(SELECT r.id, ... ${liveActual} AS actual_cents, r.expected_cents - (${liveActual}) AS difference_cents, CASE WHEN r.status = 'completed' THEN 'c` | The same subquery is embedded three times per row, and `list` also evaluates it for `COUNT(*)` and for every filtered row. This is correct but scales with entries per account unless an index on entries(account_id, occurred_at) exists. A single join or CTE would be cheaper. |
| P2 | Target existence is checked outside the write transaction | ``assertTargetExists(this.deps.repos, input.entityType, input.entityId, 'attachment');
    return transaction(this.deps.db, () => {`` | The check runs before `transaction(...)`. With a synchronous driver this is harmless for a single create. It is inconsistent with the payment fix, which deliberately moved its check inside the transaction, and it would become a gap if the driver or call path ever became async. |
| nit | Dynamic SQL built from a table/column list departs from the 'SQL written out' convention | ``const row = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM ${table} WHERE ${condition}`, foreignKeys.map(() => id));`` | CONVENTIONS.md says SQL is written out in the repository. The interpolated names are constants, so there is no injection risk, but the statements are no longer greppable. |
| nit | ERROR_CODES says invalid_transition details are { resource, from, to }, but the new test asserts only { from, to } | ``assert.deepEqual(response.json().error.details, { from: 'open', to: 'completed' });`` | The documented shape and the asserted shape disagree. One of them is wrong, and the change touched that doc row without reconciling it. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; a non-zero difference is refused as invalid_transition (409) with from/to (`const allowed = {"completed":["matched"]} as Record<string, string[]>;`; test 'refuses to complete a reconciliation whose difference is not zero' asserts 409, invalid_transition and details { from: 'open', to: 'completed' })
- met: F1: until completed, every read (single and list) shows live actual, difference and status for entries dated on or before the date, including created, changed, moved (date or account), deleted and transfer-written entries (`const liveActual = CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE COALESCE((SELECT SUM(e.amount_cents) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of), 0) END`; findById, findByIds and list now select `FROM ${live}`; tests 'follows entries created, changed, moved and deleted without a refresh' and 'follows entries written by a transfer')
- met: F1: a completed reconciliation is frozen; update, delete and refresh are refused as invalid transition; non-completed ones can still be updated, refreshed and deleted (`this.assertNotCompleted(existing, 'updated')`, `'deleted'`, `'refreshed'`; setStatus now persists `actual_cents = ?, difference_cents = ?` at completion; tests 'freezes a completed reconciliation' and 'still updates, refreshes and deletes a reconciliation that is not completed')
- met: F2: settled plus pending never exceed the invoice total; a payment that would is refused with amount_exceeds_balance carrying remainingCents (total less settled less pending) and amountCents (`const remaining = invoice.totalCents - sumForInvoice(invoice.id, 'settled') - sumForInvoice(invoice.id, 'pending'); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents);` now inside the transaction; tests 'counts pending payments against the invoice total' and 'refuses a batch whose payments together exceed the invoice')
- met: F2: balance reports paidCents, pendingCents and outstandingCents (total less both) alongside existing fields; failed or deleted payments free their amount (`outstandingCents: invoice.totalCents - paidCents - pendingCents`; test 'reports paid, pending and outstanding amounts and frees failed and deleted payments')
- met: F2: a settled payment cannot be deleted; refused as invalid transition from settled (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`; test 'refuses to delete a settled payment')
- met: F3: deleting a transfer removes its two entries in the same transaction; balances and counts return; entries unreadable; delete still audited (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { if (entryId !== null) this.deps.repos.entries.delete(entryId); }` inside the same `transaction(...)` as the audit record; test 'removes both entries of a deleted transfer')
- met: F3: deleting an account that other rows point at is refused with has_dependents and per-kind counts under entries, statements, payments, transfers, recurringRules, reconciliations (non-zero only; transfers count source or destination); a free account is still deleted (`['transfers', 'transfers', ['from_account_id', 'to_account_id']]` with `foreignKeys.map((column) => `${column} = ?`).join(' OR ')` and `if (count > 0) counts[key] = count`; tests 'refuses to delete an account that other rows point at, counting each kind' and 'names only the kinds that have rows and still deletes a free account')
- met: F4: creating an attachment or note whose target does not exist in the table of its entity type is a 400 validation error naming entityId, for every accepted entity type; existing targets accepted; a batch with one dangling target writes nothing (`throw new ValidationError(`Invalid ${resource}`, [{ path: 'entityId', message: `${entityType} does not exist` }])` with a per-type table map; tests for each type, 'does not look in the table of another entity type', 'accepts targets that exist', 'writes nothing when one row of a batch dangles')
- met: Existing tests updated only where they asserted the old behaviour; documentation kept in step; tests added for the four findings (Edits to invoice-lifecycle, invoices, reconciliations and payments tests; helper `createTarget` for attachment and note fixtures; new test/modules/books-consistency.test.ts; README, ARCHITECTURE, CONVENTIONS and ERROR_CODES edits. Per-module OpenAPI docs were updated only for the reconciliation summary.)

Questions a reviewer would ask:

- Can a pending payment's amountCents or invoiceId be changed through PATCH /payments/:id? The diff only guards create. If update allows it, pending plus settled can again exceed the invoice total.
- Does anything outside the reconciliations repository read the reconciliations table directly (reports, exports, webhooks, dashboards)? Those would still show stale stored actual_cents, difference_cents and status.
- Is `occurred_at <= r.as_of` the same comparison `actualBalance` uses, including for timestamp-valued occurred_at against a date-valued as_of?
- Deleting transfer entries through the repository skips any entry.deleted audit or event and any strict-account negative-balance check that deleting an entry through the entry service would apply. Is that intended?
- Were the OpenAPI documents and client types for the invoice balance, payment delete and account delete responses meant to change?

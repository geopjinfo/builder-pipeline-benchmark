# Run E-plain-T43-s3

Arm E-plain (builder-pipeline-plain) · task T43 (integrity-audit) · seed 3 · manifest 1ee39306c0a9dca0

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
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 27 | record.json turns |
| Wall time (agent) | 5.8 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 54 / 23692 / 2093271 / 104483 | record.json tokens |
| Cost | $0.86 | record.json costUsd (harness transcript) |
| Diff | +439 −56 in 27 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/modules/invoices/repository.ts, src/modules/reconciliations/repository.ts, src/modules/target.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.51 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 26 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.86 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.68 | transcript, by parent_tool_use_id |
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

Summary: The change meets all four findings: the diff matches the task, tests cover each behaviour, hidden tests pass, and README, ARCHITECTURE and ERROR_CODES are updated. The remaining concerns are minor: the live reconciliation SQL duplicates the existing balance logic and adds a per-row sum on every read, transfer-delete entries bypass entry-level audit, and the freeze and batch tests are thin.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Live ledger-balance SQL duplicated instead of reusing the existing balance computation | `const ledgerBalance = 'SELECT COALESCE(SUM(e.amount_cents), 0) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of';` | The repository already has `actualBalance(accountId, asOf)`, which refresh uses. The view now carries a second copy of the rule for what counts as 'on or before its date'. The sign of the difference (`expected_cents - live_actual`) is also restated in SQL. If one copy changes (date format, timestamp handling, sign), reads and refresh will silently disagree. Nothing in the tests ties the two together. |
| P2 | Every reconciliation read, including the list COUNT, evaluates a correlated ledger sum per row | ``SELECT COUNT(*) AS count FROM ${current}${clause}` and `FROM ${current}${clause} ORDER BY as_of DESC ... LIMIT ? OFFSET ?`` | The view computes a SUM over entries for every non-completed reconciliation before the filter, ordering and LIMIT apply. List cost therefore grows with reconciliations times entries, not with the page size. It is correct, but the cost is unmentioned and there is no index note on entries(account_id, occurred_at). |
| P2 | Transfer delete removes entries through the entries repository directly | `this.deps.repos.entries.delete(entryId);` | The task says the transfer delete is audited as today, and that holds. But the two entry deletions leave no entry-level audit row or event, unlike an entry deleted through the entry service. Subscribers that track entry.deleted (such as the outbox) will not see these removals. This may be intended, but the change does not say. |
| P2 | Dependents counting uses a string sniff and one query per kind | `const params = condition.includes('OR') ? [id, id] : [id];` | Deriving the parameter count from `condition.includes('OR')` is brittle if a condition is added later. The table and condition list is also built from string fragments. Passing the param count explicitly, or one UNION query, would be sturdier. |
| P2 | Test gaps around the freeze and the over-commit paths | `await createEntry(ctx, { accountId: account.id, amountCents: 50, occurredAt: '2024-05-02' });` | The freeze test only adds an entry after completion. It does not move, change or delete one, nor change the entry's account, which are the paths the finding names. Pending-payment overcommit is tested only through single creates, not through `/payments/batch` with two payments that together exceed the total. |
| nit | Test helper rebinds its `overrides` parameter | `overrides = { ...overrides, entityId: await createTarget(ctx, String(overrides.entityType ?? 'entry')) };` | Reassigning the parameter in createAttachment and createNote works, but a local variable would be clearer. |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; a non-zero difference gives 409 invalid_transition with from and to in the details (`if (to === 'completed' && existing.differenceCents !== 0) { throw new InvalidTransitionError('Reconciliation', existing.status, to); }`; test 'refuses to complete a reconciliation whose difference is not zero' asserts details `{ from: 'open', to: 'completed' }`)
- met: F1: reads of a non-completed reconciliation (alone or in a list) follow every entry of its account dated on or before its date, including created, changed, moved, deleted and transfer-written entries (The `current` view computes `live_actual` from `entries` on every read, and findById, findByIds and list all select `FROM ${current}`. The test 'follows entries created, moved, changed and deleted inside its window' covers amount, date and account moves plus delete. The test 'follows entries written by a transfer' covers transfers.)
- met: F1: a completed reconciliation is frozen, and update, delete and refresh are refused as invalid transitions (`CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE (...)`; `assertNotCompleted(this.get(id), 'updated'|'deleted'|'refreshed')`; setStatus now persists `actual_cents` and `difference_cents` at completion; test 'freezes a completed reconciliation')
- met: F1: a non-completed reconciliation can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed')
- met: F2: settled and pending payments together never exceed the invoice total; a refusal uses amount_exceeds_balance with remainingCents and amountCents (`const outstanding = invoice.totalCents - this.deps.repos.invoices.paidCents(invoice.id) - this.deps.repos.invoices.pendingCents(invoice.id);` test 'counts pending payments against the invoice total' asserts `{ remainingCents: 4000, amountCents: 4001 }`)
- met: F2: balance reports paidCents, pendingCents and outstandingCents (total less both) alongside the existing fields (`pendingCents,` and `outstandingCents: invoice.totalCents - paidCents - pendingCents` in InvoiceService.balance; invoices.test.ts deepEqual updated)
- met: F2: a failed or deleted payment frees its amount (paymentsTotal filters on `status = ?` ('pending' or 'settled'); test 'frees the amount of a payment that fails or is deleted')
- met: F2: a settled payment cannot be deleted and the refusal is an invalid transition from settled (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`; test 'refuses to delete a settled payment')
- met: F3: deleting a transfer removes its two entries in the same operation and keeps the audit (Inside the same `transaction(...)`: `for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId); }`, with the audit.record call unchanged; test 'removes both entries with the transfer' checks balances, a 404 on the entries, and the audit trail)
- met: F3: deleting an account that other rows reference gives has_dependents with per-kind counts under the named keys, non-zero only, transfers counted on either side (the `referencing` list with `'from_account_id = ? OR to_account_id = ?'`; tests assert `{ entries: 3, statements: 1, payments: 1, transfers: 2, recurringRules: 1, reconciliations: 1 }` and `{ reconciliations: 1 }`)
- met: F3: an account nothing points at is still deleted (test asserts 204 for `lonely`)
- met: F4: an attachment or note whose target does not exist in the table of its entity type gives 400 with details naming entityId, for every entity type each accepts (`assertTargetExists(...)` throws `ValidationError(..., [{ path: 'entityId', ... }])`; the map covers account, entry, invoice, payment and counterparty; tests loop over each type and check `details[0].path === 'entityId'`)
- met: F4: a batch with one dangling target writes nothing (test 'writes nothing from a batch with one dangling target' asserts 400 and a total of 0 for both attachments and notes)
- met: Existing tests updated only where they asserted the old behaviour, documentation kept in step, tests added (README, ARCHITECTURE and ERROR_CODES updated; new test/modules/ledger-consistency.test.ts; the other test edits are fixture changes (valid targets, larger invoice totals, a matched reconciliation before complete))

Questions a reviewer would ask:

- Can a pending payment's amountCents, an attachment's entityId, or a note's entityId be changed through PATCH? If so, are the overcommit and target-existence rules enforced there too?
- Does `actualBalance` (used by refresh) use exactly the same date comparison and sign convention as the new `current` view? If entries can carry full timestamps, is `occurred_at <= r.as_of` still right?
- Is it intended that entries removed with a transfer produce no entry-level audit row or event?
- Can `allowed.completed` still contain 'open'? The new difference check makes that safe, but should the transition table itself say 'matched' only?
- Are strict-account balance rules deliberately skipped when removing a transfer's credit entry?

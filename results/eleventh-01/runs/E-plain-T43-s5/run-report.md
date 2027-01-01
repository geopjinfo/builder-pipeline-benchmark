# Run E-plain-T43-s5

Arm E-plain (builder-pipeline-plain) · task T43 (integrity-audit) · seed 5 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 445/445 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 31 | record.json turns |
| Wall time (agent) | 7.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 60 / 24013 / 2468069 / 110169 | record.json tokens |
| Cost | $0.93 | record.json costUsd (harness transcript) |
| Diff | +389 −56 in 27 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/modules/payments/openapi.ts, src/modules/reconciliations/openapi.ts, src/modules/reconciliations/repository.ts; forbidden touched: docs/ERROR_CODES.md; patch size ratio 2.26 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/cli/attachments.test.ts (2 to 2 tests); test/cli/notes.test.ts (2 to 2 tests); test/client/attachments.test.ts (4 to 4 tests); test/client/notes.test.ts (4 to 4 tests); test/client/payments.test.ts (4 to 4 tests); test/client/reconciliations.test.ts (4 to 4 tests); test/helpers.ts (0 to 0 tests); test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/attachments.test.ts (13 to 13 tests); test/modules/invoices.test.ts (14 to 14 tests); test/modules/notes.test.ts (12 to 12 tests); test/modules/payments.test.ts (16 to 16 tests); test/modules/reconciliations.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 30 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.93 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.78 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: reconciliations are computed live until completed and frozen on completion, the payment cap counts pending payments inside the transaction, transfer and account deletes keep the books consistent, and attachment and note targets are validated. Tests are thorough and existing fixtures were adjusted only where they encoded the old behaviour. Remaining concerns are minor: a fragile parameter-selection trick, copied lookup maps, entry removal without audit or events, and an unchecked payment update path.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Dependents query picks its parameter list by searching the SQL text | ``const row = queryOne<{ count: number }>(this.db, sql, sql.includes('OR') ? [id, id] : [id]);`` | Whether one or two parameters are bound depends on a case-sensitive substring match of the SQL string. This works today, but any later query that contains 'OR' (a table or alias name, say) would silently bind the wrong parameter count. Carrying the parameter list in each tuple would remove the hazard. |
| P2 | Transfer delete removes the entries through the repository, bypassing the entry delete path | ``this.deps.repos.entries.delete(entryId);` followed by only `transfer.deleted` audit and event` | The two entries disappear without an entry audit row or an entry.deleted event. A consumer of the outbox or webhooks sees the transfer removed but never hears that the entries were. If the entry service normally emits these, the books and the event stream diverge. The task says to audit the delete 'as today', so this may be intended, but it is worth confirming. |
| P2 | Other write paths on a payment are not guarded against exceeding the invoice total | **unanchored** | Only create was changed. If a pending payment's amountCents or invoiceId can be changed through PATCH, a pending payment could be raised after creation and the settled-plus-pending invariant would break. The diff neither shows that path nor tests it. |
| P2 | The target-existence map is duplicated and refuses any unmapped entity type as 'does not exist' | ``if (!repos[entityType]?.exists(entityId)) { throw new ValidationError('Invalid note', [{ path: 'entityId', message: `${entityType} does not exist` }]);`` | The identical map is copied into AttachmentService and NoteService. If the enum ever gains a type that is not in the map, every create for that type fails with a misleading 'does not exist' message instead of a compile error. A shared helper keyed on the enum would be safer. |
| nit | Live reconciliation values recompute the same correlated subquery several times per row | ``const statusExpr = `CASE WHEN r.status = 'completed' THEN 'completed' WHEN r.expected_cents - ${liveActual} = 0 ...``` | actual, difference and status each embed the sum, and the status filter embeds it again. That is acceptable for small tables, but it scales with entry volume unless entries are indexed on (account_id, occurred_at). |

Acceptance points:

- met: F1: only a matched reconciliation can be completed; completing one with a non-zero difference is a 409 invalid_transition with from and to (`if (to === 'completed' && existing.differenceCents !== 0) { throw new InvalidTransitionError('Reconciliation', existing.status, to); }`; test 'refuses to complete a reconciliation whose difference is not zero' asserts details {from:'open',to:'completed'})
- met: F1: while not completed, every read (single or list) shows the live actual balance, difference and status (`liveActual = '(SELECT COALESCE(SUM(e.amount_cents), 0) FROM entries e WHERE e.account_id = r.account_id AND e.occurred_at <= r.as_of)'` feeds `selectColumns`, used by findById, the ids lookup and list. The status filter uses `statusExpr`. Test 'shows entries created, moved, changed, deleted and transferred on every read' compares the list item with the single read)
- met: F1: a completed reconciliation is frozen (numbers fixed; update, delete and refresh refused as invalid transition) (`CASE WHEN r.status = 'completed' THEN r.actual_cents ELSE ...`; setStatus now writes `actual_cents = ?, difference_cents = ?` at completion; `assertNotCompleted(existing, 'updated'|'deleted'|'refreshed')`; test 'freezes a completed reconciliation...')
- met: F1: a non-completed reconciliation can still be updated, refreshed and deleted (test 'still updates, refreshes and deletes a reconciliation that is not completed')
- met: F2: settled plus pending payments never exceed the invoice total; refusal uses amount_exceeds_balance with remainingCents and amountCents (`const remaining = invoice.totalCents - sumForInvoice(invoice.id, 'settled') - sumForInvoice(invoice.id, 'pending'); if (input.amountCents > remaining) throw new AmountExceedsBalanceError(remaining, input.amountCents);` the check runs inside the transaction, so a batch is covered; test asserts details {remainingCents:3000, amountCents:3001})
- met: F2: invoice balance reports paidCents, pendingCents and outstandingCents alongside the existing fields (`pendingCents` added to InvoiceBalance; `outstandingCents: invoice.totalCents - paidCents - pendingCents`; updated invoices.test.ts)
- met: F2: a failed or deleted payment frees its amount (test 'frees the amount of a failed or deleted payment'; the pending sum is computed live from payment rows)
- met: F2: a settled payment cannot be deleted (409 invalid transition from settled) (`if (existing.status === 'settled') { throw new InvalidTransitionError('Payment', existing.status, 'deleted'); }`; test asserts details.from === 'settled')
- met: F3: deleting a transfer removes its two entries in the same operation; the delete is still audited (`for (const entryId of [existing.debitEntryId, existing.creditEntryId]) { ... this.deps.repos.entries.delete(entryId); }` inside the same `transaction`; test checks balances, 404 on both entries, and the audit actions ['transfer.created','transfer.deleted'])
- met: F3: deleting an account with referencing rows is refused with has_dependents and a non-zero count per kind under entries, statements, payments, transfers, recurringRules, reconciliations; transfers count source or destination; an unreferenced account is still deleted (`dependents()` sources list including `'SELECT COUNT(*) ... FROM transfers WHERE from_account_id = ? OR to_account_id = ?'`; `if (count > 0) counts[key] = count;`; tests assert the full details object, the source-side case and a plain delete)
- met: F4: an attachment or note whose target is missing from the table of its entity type is a 400 validation error naming entityId, for every accepted type; an existing target is accepted; a batch with one dangling target writes nothing (`throw new ValidationError('Invalid attachment', [{ path: 'entityId', message: ... }])` in both services; tests loop over every entity type, check the cross-type lookup, and check that a batch writes nothing)
- met: Existing tests updated only where they asserted the old behaviour; docs kept in step; new tests added (Fixtures changed to use real targets, a matching reconciliation and invoice totals that fit; README, ARCHITECTURE and ERROR_CODES edited; new test/modules/audit-findings.test.ts)

Questions a reviewer would ask:

- Can a pending payment's amountCents or invoiceId be changed through PATCH, and if so what stops it from exceeding the invoice total?
- Should the two entries removed by a transfer delete emit entry audit rows or entry.deleted events, or is a transfer-level audit and event enough?
- Are the entity-type enums for attachments and notes exactly the types in the map? Is there a test that fails if a type is added to an enum but not to the map?
- Is there an index on entries(account_id, occurred_at) to support the per-row balance subquery in reconciliation reads and the status filter?

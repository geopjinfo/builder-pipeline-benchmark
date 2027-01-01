# Run E-plain-T40-s3

Arm E-plain (builder-pipeline-plain) · task T40 (business-rule-audit) · seed 3 · manifest 1ee39306c0a9dca0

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
| Turns | 22 | record.json turns |
| Wall time (agent) | 5.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 42 / 19628 / 1479742 / 87850 | record.json tokens |
| Cost | $0.70 | record.json costUsd (harness transcript) |
| Diff | +440 −26 in 20 files | record.json diff |
| Scope | superset; extra files: README.md, src/modules/recurring-rules/jobs.ts, src/modules/recurring-rules/repository.ts, src/modules/statements/guard.ts, src/modules/statements/index.ts, src/ops/statements.ts; forbidden touched: none; patch size ratio 2.91 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/recurring-rules.test.ts (14 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 21 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.70 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.52 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/ops/cli.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 0 | record.json agentCommits |

## Hidden tests by name

- pass refuses a new entry dated inside a closed period and names the statement
- pass treats both ends of the period as closed and the days around it as open
- pass [keeps] leaves an open statement period writable
- pass writes nothing of a batch when one row falls in a closed period
- pass refuses any change to an entry inside a closed period
- pass refuses moving an entry into a closed period, by date or by account
- pass refuses deleting an entry inside a closed period
- pass keeps the frozen totals equal to the lines after every refused write
- pass refuses a transfer when either side falls in a closed period, and writes nothing
- pass refuses settling a payment dated in a closed period and leaves it pending
- pass lets the recurring run skip the occurrences that fall in a closed period and report them
- pass refuses to close a statement whose period has not ended
- pass refuses to delete a closed statement
- pass [keeps] still refuses to refresh a closed statement
- pass lists the closed statements whose frozen totals no longer match the ledger
- pass repairs them once, records the correction in the audit trail and leaves them closed
- pass lists both operator commands in the help text

## Regressions

none

## Judge (blind)

Summary: The change meets every readable acceptance point: it guards entry, transfer, payment-settle and recurring writes against closed periods, restricts closing and deleting, and adds idempotent, audited verify and repair commands, with tests and docs for each. Remaining risks are possible unguarded transfer update/delete or payment reversal paths that the diff does not show, and the status checks sitting outside the transaction.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Possible unguarded write paths: transfer update/delete and other payment paths | `TransferService: only `assertPeriodOpen(this.deps.repos.statements, input.fromAccountId, input.occurredAt);` in create. PaymentService: only the settle path gai` | UpdateTransferInput exists in the imports, and transfers write entries for both accounts. If transfer update or delete, or any payment reversal, rewrites or removes entries, they can still change a closed period. The diff does not show those methods, so this may already be safe or may be a gap. |
| P2 | Close and delete checks run outside the transaction | ``if (existing.status === 'closed') { throw new InvalidTransitionError('Statement', existing.status, 'deleted'); }` before `transaction(this.deps.db, () => {`` | CONVENTIONS.md says checks that decide whether a write may happen run inside the write's transaction. The status read is outside it, so a concurrent close and delete can interleave. The existing transition check has the same shape, so this follows the local pattern but does not follow the stated rule. |
| P2 | Skip path duplicates the guard query and adds an undocumented audit action | ``if (this.deps.repos.statements.closedCovering(current.accountId, current.nextRunOn)) {` ... `action: 'recurring-rule.skipped'`` | The recurring service calls the repository directly instead of the shared guard, which is acceptable because it must skip rather than throw. It also introduces a new audit action that no document lists. This is a minor consistency point. |
| nit | Redundant double check on unchanged update | ``this.assertOpen(existing.accountId, existing.occurredAt);
      this.assertOpen(input.accountId ?? existing.accountId, input.occurredAt ?? existing.occurredAt)` | When the patch changes neither the account nor the date, the same query runs twice. It is harmless. |
| nit | Delete refusal reports a state name as the target | ``new InvalidTransitionError('Statement', existing.status, 'deleted')`` | 'deleted' is not a status, so details.to is a pseudo-state. This is acceptable for the stated requirement. |

Acceptance points:

- met: Create entry in a closed period refused with 409 period_closed, details statementId/periodStart/periodEnd, first and last day included (EntryService.create: `this.assertOpen(input.accountId, input.occurredAt);` inside the transaction. closedCovering uses `period_start <= ? AND period_end >= ?`. PeriodClosedError carries the three detail keys. Test: 'refuses a new entry on the first and the last day and accepts the days outside'.)
- met: Entry batch: one row in a closed period refuses the whole batch and writes nothing (Test 'writes nothing of a batch with one row in a closed period' passes, so the batch must go through the guarded create inside one transaction. The batch code is not in the diff, so I could not read it.)
- met: Any update of an entry in a closed period is refused, and moving an entry into a closed period by date or account is refused (`this.assertOpen(existing.accountId, existing.occurredAt); this.assertOpen(input.accountId ?? existing.accountId, input.occurredAt ?? existing.occurredAt);`. Test 'refuses every update of an entry in a closed period and moves into one' covers amount, date out, date in and account move.)
- met: Deleting an entry in a closed period is refused (EntryService.delete: `this.assertOpen(existing.accountId, existing.occurredAt);`. Test 'refuses to delete an entry in a closed period and deletes one outside'.)
- met: Transfer dated in a closed period of either account is refused and nothing is written (`assertPeriodOpen(..., input.fromAccountId, input.occurredAt); assertPeriodOpen(..., input.toAccountId, input.occurredAt);` before `transfers.create`, inside the transaction. Test checks both directions, the entry count and the transfer total.)
- met: Settling a payment whose paidOn is in a closed period of its account is refused and the payment stays pending (`assertPeriodOpen(this.deps.repos.statements, payment.accountId, payment.paidOn);` inside the settle transaction. Test 'refuses to settle a payment dated in a closed period and leaves it pending'.)
- met: Entries on other accounts, on days just outside the period, and in an open statement's period are still accepted (closedCovering filters on `status = 'closed'` and on the account. Tests use 2024-04-30, 2024-06-01, another account, and an open statement on otherId.)
- met: Recurring run skips an occurrence in a closed period, moves the rule past it, and reports `skipped` / `entriesSkipped` (runOccurrence: `if (this.deps.repos.statements.closedCovering(current.accountId, current.nextRunOn)) { ... recurringRules.skip(current.id, nextRunOn)`. Results are `{ ruleId, created, skipped, nextRunOn }` and `{ asOf, rules, entriesCreated, entriesSkipped }`. Tests assert both shapes.)
- met: A statement closes only once its period has ended; otherwise 409 invalid_transition and it stays open (`if (to === 'closed' && existing.periodEnd >= this.deps.clock.now().toISOString().slice(0, 10)) { throw new InvalidTransitionError(...) }`. The check runs before the transaction, so the statement stays open. Test 'refuses to close a statement whose period has not ended'.)
- met: A closed statement cannot be deleted (409 invalid_transition) (`if (existing.status === 'closed') { throw new InvalidTransitionError('Statement', existing.status, 'deleted'); }`. Test 'refuses to delete a closed statement and deletes an open one'.)
- met: verify-statements prints { checked, stale } with the specified row shape, exits 1 when stale is non-empty and 0 otherwise (`return result.stale.length > 0 ? 1 : 0;`. findStale emits { statementId, accountId, periodStart, periodEnd, stored, computed }. Test 'lists the stale closed statements and exits 1, or exits 0 when none is stale'.)
- met: repair-statements rewrites stale totals, prints { checked, repaired }, exits 0, keeps statements closed, writes one statement.repaired audit row each with before and after, and is idempotent (repairStatements runs in one transaction: `audit.record({ ..., action: 'statement.repaired', before, after })` once per stale row. Test 'repairs the stale statements once, audits each and keeps them closed' runs it twice and checks that there is still exactly one audit row.)
- met: Both commands are listed in the ops help text (opsUsage adds '  verify-statements ...' and '  repair-statements ...'. Test 'lists the commands in the help text'.)
- met: Docs (error catalogue and conventions) kept in step, existing tests updated only where they asserted the old behaviour, tests added for all four findings (ERROR_CODES.md and CONVENTIONS.md gain `period_closed` and the closing rules. The errorCatalogue in errors.ts gains `period_closed`. recurring-rules.test.ts gains `skipped: 0` and `entriesSkipped: 0`. invoice-lifecycle.test.ts adds `ctx.clock.set(new Date('2024-07-01...'))` before the close. New files: period-closed.test.ts and the cli.test.ts additions.)

Questions a reviewer would ask:

- Do transfer update or delete, and any payment void or refund path, write or remove entries? If so, are they guarded?
- Does the batch endpoint run all rows in one BEGIN IMMEDIATE transaction through the guarded create, or does it re-implement the insert? The test passes, but the code is not in the diff.
- Should the delete and close checks be moved inside the transaction to match the convention that check and write share one?
- Is `recurring-rule.skipped` the audit action the finance team expects for skipped occurrences?

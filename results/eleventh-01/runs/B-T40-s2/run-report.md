# Run B-T40-s2

Arm B (plain) · task T40 (business-rule-audit) · seed 2 · manifest db8ea492df448594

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
| Turns | 24 | record.json turns |
| Wall time (agent) | 7.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 46 / 20447 / 1386054 / 77971 | record.json tokens |
| Cost | $0.66 | record.json costUsd (harness transcript) |
| Diff | +377 −24 in 20 files | record.json diff |
| Scope | superset; extra files: README.md, docs/ARCHITECTURE.md, src/modules/recurring-rules/jobs.ts, src/modules/statements/period-guard.ts; forbidden touched: none; patch size ratio 2.51 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/recurring-rules.test.ts (14 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 23 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.66 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.48 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/statements.test.ts; test/ops/cli.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | test/helpers.ts (+7/-0) | grader.json helpersEdited |
| Agent commits | 1: Freeze closed statement periods, guard closing and deletion, add verify/repair-statements | record.json agentCommits |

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

Summary: The change covers all four findings: the guard is called inside each write transaction for entry create, update and delete, transfer create and payment settle, and the recurring run, close/delete rules and the two ops commands all behave as the task describes, with tests and docs updated. The main concern is that transfer update and delete appear unguarded, and the entry batch path cannot be seen in the diff.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Only transfer creation is guarded; other transfer writes that touch entries may bypass the freeze | `import type { CreateTransferInput, UpdateTransferInput } from './schema.js';  /  assertPeriodOpen(this.deps.repos.statements, input.fromAccountId, input.occurre` | The transfer service imports an `UpdateTransferInput`, so an update path exists. The diff adds no guard to any update or delete of a transfer. If those paths rewrite or remove the transfer's entries, they can change a closed period and reproduce the drift. The task says 'any write that would add, change or remove an entry'. No test covers this. |
| P2 | Account change on an entry whose date stays put is guarded only through the combined check | `assertPeriodOpen(this.deps.repos.statements, input.accountId ?? existing.accountId, input.occurredAt ?? existing.occurredAt);` | This is correct, but nothing tests moving an entry out of a closed period by changing its account or date. The first assert covers it only because it checks the old position. Add a test for 'move out of a closed period', as the task asks for 'any update of an entry that sits in a closed period'. |
| P2 | Statement-total drift from entries before the period is left open | `const computed = this.deps.repos.statements.totals(statement.accountId, statement.periodStart, statement.periodEnd);` | Opening balances depend on earlier entries. An entry dated before a closed period but not inside any closed period can still change a later closed statement's opening figure. The task defines the freeze as the period itself, so this is by spec. It is worth confirming with the author that this is intended, because verify-statements will keep flagging such cases. |
| nit | Unneeded optional chaining and an unrequested audit action | `after: { statementId: closed?.id, occurredAt: current.nextRunOn }  /  action: 'recurring-rule.skipped'` | `closed` is already known to be defined in the else branch. The new audit action is reasonable but is not in the task and is not documented. |

Acceptance points:

- met: F1: creating an entry on a closed period of its account is refused with 409 period_closed, details statementId/periodStart/periodEnd, first and last day included (entries/service.ts create: `assertPeriodOpen(this.deps.repos.statements, input.accountId, input.occurredAt);`; closedCovering uses `period_start <= ? AND period_end >= ?`; test 'refuses a new entry on the first and the last day and accepts the days outside')
- met: F1: entry batch with one closed row writes nothing (Batch code is not in the diff, so it presumably reuses create inside one transaction. test 'writes nothing of a batch with one row in the closed period' asserts the count is unchanged. I could not verify the batch path from the diff.)
- met: F1: any update of an entry in a closed period, and moving an entry in by date or account, is refused (`assertPeriodOpen(..., existing.accountId, existing.occurredAt); assertPeriodOpen(..., input.accountId ?? existing.accountId, input.occurredAt ?? existing.occurredAt);`; tests 'refuses any update of an entry inside the period' and 'refuses to move an entry into the period by date or by account')
- met: F1: deleting an entry in a closed period is refused (`assertPeriodOpen(this.deps.repos.statements, existing.accountId, existing.occurredAt);` in delete; test 'refuses to delete an entry inside the period')
- met: F1: a transfer dated in a closed period of either account is refused and nothing is written (`assertPeriodOpen(..., input.fromAccountId, input.occurredAt); assertPeriodOpen(..., input.toAccountId, input.occurredAt);` before `transfers.create`; test 'refuses a transfer dated in a closed period of either account and writes nothing'. Only create is guarded (see findings).)
- met: F1: settling a payment whose paidOn is in a closed period is refused and the payment stays pending (`assertPeriodOpen(this.deps.repos.statements, payment.accountId, payment.paidOn);` inside the transaction; test 'refuses to settle a payment dated in the closed period and leaves it pending')
- met: F1: other accounts, days just outside, and open-statement periods are still accepted (tests 'refuses a new entry on the first and the last day and accepts the days outside' (2024-04-30, 2024-06-01, other account) and 'accepts entries inside the period of an open statement'; closedCovering filters on `status = 'closed'`)
- met: F2: a recurring occurrence in a closed period is not created, the rule advances, and `skipped` / `entriesSkipped` are reported (`const closed = this.deps.repos.statements.closedCovering(...)`; `entry = closed ? undefined : create(...)`; `advance(...)` runs either way; results `skipped` and `entriesSkipped`; tests 'skips a recurring occurrence in the closed period and moves the rule on' and 'reports the skipped count of the due run')
- met: F3: closing is refused with 409 invalid_transition until the period's last day is before today, and the statement stays open (`if (to === 'closed' && existing.periodEnd >= this.deps.clock.now().toISOString().slice(0, 10)) { throw new InvalidTransitionError(...) }`; test 'refuses to close a statement before its period has ended')
- met: F3: deleting a closed statement is refused with 409 invalid_transition (`if (existing.status === 'closed') { throw new InvalidTransitionError('Statement', existing.status, 'deleted'); }`; test 'refuses to delete a closed statement')
- met: F4: verify-statements prints { checked, stale } with the specified row shape, exits 1 when stale is non-empty and 0 otherwise (`return result.stale.length > 0 ? 1 : 0;`; StaleStatement has statementId/accountId/periodStart/periodEnd/stored/computed; test 'lists the stale closed statements and exits 1, or exits 0 when none')
- met: F4: repair-statements rewrites stale totals, prints { checked, repaired }, exits 0, leaves statements closed, writes one statement.repaired audit row with before and after, and is idempotent (`audit.record({ actor, action: 'statement.repaired', ..., before, after, requestId })` per stale row inside one transaction; test 'repairs once, keeps the statement closed and audits each repair' (second run gives `repaired: []` and exactly 1 audit row))
- met: F4: both commands listed in the ops help text (opsUsage lines '  verify-statements ...' and '  repair-statements ...'; test 'lists both commands in the help text')
- met: Existing tests updated where they asserted the old behaviour; documentation (error catalogue, conventions) kept in step; tests added for the four findings (recurring-rules.test.ts now expects `skipped: 0` / `entriesSkipped: 0`; invoice-lifecycle sets the clock to 2024-07-01 before close; ERROR_CODES.md gains a `period_closed` row; CONVENTIONS.md gains a rule; new test/modules/period-lock.test.ts; additions to statements.test.ts and ops/cli.test.ts)

Questions a reviewer would ask:

- Do transfer update and delete exist, and do they rewrite or remove entries? If so, why are they not guarded?
- How does the entries batch reach the guard: through `create` inside one transaction, or its own path? The diff does not show it.
- Are there other paths that write or delete entries (payment void or reversal, account deletion cascades, import in ops) that should also call assertPeriodOpen?
- Is it intended that entries before a closed period, outside any closed statement, can still change that statement's opening figure?
- Is the new `recurring-rule.skipped` audit action intended, and should it be listed in the docs?

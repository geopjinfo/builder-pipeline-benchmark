# Run E-plain-T40-s4

Arm E-plain (builder-pipeline-plain) · task T40 (business-rule-audit) · seed 4 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 440/440 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 24 | record.json turns |
| Wall time (agent) | 7.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 46 / 19150 / 1584463 / 83824 | record.json tokens |
| Cost | $0.69 | record.json costUsd (harness transcript) |
| Diff | +392 −26 in 18 files | record.json diff |
| Scope | superset; extra files: README.md, src/modules/recurring-rules/jobs.ts, src/modules/statements/period-guard.ts, src/ops/statements.ts; forbidden touched: none; patch size ratio 2.61 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/recurring-rules.test.ts (14 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 23 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.69 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.54 | transcript, by parent_tool_use_id |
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

Summary: The change adds a shared `assertPeriodOpen` guard to entry create, update, delete, transfer create and payment settle, makes recurring runs skip closed occurrences, adds the close and delete rules, and adds verify and repair commands. Tests cover the boundaries and idempotency, and docs are updated. The main gap is that other transfer write paths (update, delete) appear unguarded, and the recurring skip check sits outside the write transaction.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Transfer update and delete paths are not guarded | `import type { CreateTransferInput, UpdateTransferInput } from './schema.js'; ... only `assertPeriodOpen(this.deps.repos, input.fromAccountId, input.occurredAt);` | The transfer service imports `UpdateTransferInput`, so an update route likely exists, and a delete route may too. Changing the date, amount or accounts of an existing transfer, or deleting it, would change or remove the entries it wrote inside a closed period. The task says any write that would change or remove an entry in a closed period must be refused, and the diff guards only transfer creation. If those routes touch entries, the freeze has a hole. The code is not visible here, so this needs confirming. |
| P2 | Closed-period check for recurring occurrences runs outside the write transaction | `const closed = this.deps.repos.statements.closedCovering(current.accountId, current.nextRunOn) !== undefined;
      rule = transaction(this.deps.db, () => this.` | CONVENTIONS says a check that decides whether a write may happen runs inside the same transaction as the write. Here the lookup is made before `transaction(...)`. A statement closed between the lookup and the insert would still receive an entry. Every other guard in the diff is correctly inside the transaction. |
| P2 | Closed-status check on delete is made before the transaction | `const existing = this.get(id);
    if (existing.status === 'closed') {
      throw new InvalidTransitionError('Statement', existing.status, 'deleted');
    }

 ` | The status is read outside the transaction that deletes, so a concurrent close can slip through. The window is small, and the existing transition check has the same shape. |
| nit | Duplicated clock construction in the CLI | `io.now ? { ...systemClock, now: io.now } : systemClock` | The same expression appears twice and could be a single local constant. |

Acceptance points:

- met: Create entry in a closed period (first and last day included) refused 409 period_closed with statementId, periodStart, periodEnd in details (`assertPeriodOpen(this.deps.repos, input.accountId, input.occurredAt);` inside the create transaction; `closedCovering` uses `period_start <= ? AND period_end >= ?`; `PeriodClosedError` carries `{ statementId, periodStart, periodEnd }`; test 'refuses a new entry on the first and the last day, accepts the days just outside and other accounts')
- met: Entry batch: one row in a closed period and nothing of the batch is written (The diff does not touch the batch code. It is covered only if the batch goes through the guarded create in one transaction. Test 'writes nothing of a batch with one row in a closed period' asserts 409 and an unchanged entry count, and the hidden tests passed.)
- met: Update of an entry in a closed period, and moving into a closed period by date or account, refused (`assertPeriodOpen(this.deps.repos, existing.accountId, existing.occurredAt); assertPeriodOpen(this.deps.repos, input.accountId ?? existing.accountId, input.occurredAt ?? existing.occurredAt);` plus test 'refuses any update or delete of an entry in the period, and moves into it')
- met: Delete of an entry in a closed period refused (`assertPeriodOpen(this.deps.repos, existing.accountId, existing.occurredAt);` in `delete`)
- met: Transfer dated in a closed period of either account refused and nothing written (`assertPeriodOpen(this.deps.repos, input.fromAccountId, input.occurredAt); assertPeriodOpen(this.deps.repos, input.toAccountId, input.occurredAt);` inside the transaction; test 'refuses a transfer dated in a closed period of either account and writes nothing')
- met: Settling a payment whose paidOn is in a closed period is refused and the payment stays pending (`assertPeriodOpen(this.deps.repos, payment.accountId, payment.paidOn);` inside the settle transaction; test 'keeps a payment pending when its payment date is in a closed period')
- met: Other accounts, days just outside the period, and open statements' periods are accepted as before (Tests accept 2024-04-30, 2024-06-01 and another account; test 'accepts entries inside the period of an open statement')
- met: Recurring run skips an occurrence in a closed period, still moves the rule past it, and reports `skipped` and `entriesSkipped` (`const entry = closed ? undefined : ...create(...)` followed by `advance(...)` in `step`; `return { ruleId: id, created, skipped, nextRunOn: rule.nextRunOn }`; `return { asOf, rules: due.length, entriesCreated, entriesSkipped }`; tests assert `{ created: 1, skipped: 1, nextRunOn: '2024-07-15' }`)
- met: Closing is allowed only once the period's last day is before today; otherwise 409 invalid_transition and the statement stays open (`if (to === 'closed' && existing.periodEnd >= this.deps.clock.now().toISOString().slice(0, 10)) { throw new InvalidTransitionError(...) }`; test 'refuses to close before the period has ended, then closes once the day has passed' covers the same-day boundary)
- met: A closed statement cannot be deleted (409 invalid_transition) (`if (existing.status === 'closed') { throw new InvalidTransitionError('Statement', existing.status, 'deleted'); }`)
- met: verify-statements prints { checked, stale } with the specified row shape and exits 1 when stale is not empty, 0 otherwise; listed in help (`return result.stale.length > 0 ? 1 : 0;`; `'  verify-statements            list closed statements with stale totals (exit 1 when any)'`; test asserts the exact report)
- met: repair-statements rewrites stale totals, prints { checked, repaired }, exits 0, keeps statements closed, writes one `statement.repaired` audit row with before and after, and is idempotent (`audit.record({ ..., action: 'statement.repaired', ..., before, after })` inside one transaction; test asserts status 'closed', closing 5700, one audit row with before and after, and a second run returning `repaired: []`)
- met: Docs (error catalogue and conventions) kept in step; existing tests updated; new tests added (ERROR_CODES.md gains `period_closed`; CONVENTIONS.md section added; `errorCatalogue` gains `period_closed`; recurring-rules and invoice-lifecycle tests updated; new test/modules/period-closure.test.ts and ops tests)

Questions a reviewer would ask:

- Do transfers have update or delete routes? If so, do they rewrite or remove entries, and where is the period guard for them?
- How does the entry batch reach the guard (through `EntryService.create` in one transaction, or directly via the repository)? The diff does not show it.
- Are there other writers of entries, such as payment un-settle or refund, reconciliation adjustments, or the ops import, that should honour the freeze?
- Should the skip decision in `materialize` run inside the transaction, as the conventions require?
- Is UTC the intended basis for 'the current date as the service sees it' when closing a statement?

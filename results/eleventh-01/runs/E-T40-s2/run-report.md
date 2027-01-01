# Run E-T40-s2

Arm E (builder-pipeline) · task T40 (business-rule-audit) · seed 2 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 439/439 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 22 | record.json turns |
| Wall time (agent) | 4.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 38 / 16395 / 1309208 / 90159 | record.json tokens |
| Cost | $0.66 | record.json costUsd (harness transcript) |
| Diff | +349 −10 in 17 files | record.json diff |
| Scope | superset; extra files: README.md, src/modules/recurring-rules/jobs.ts, src/modules/statements/guard.ts; forbidden touched: none; patch size ratio 2.24 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/recurring-rules.test.ts (14 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 20 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.66 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.50 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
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

Summary: The change closes all four findings: a shared `assertPeriodOpen` guard on every entry-writing path shown in the diff, skip-and-advance in the recurring run, close-after-period-end and no-delete rules for statements, and verify/repair ops commands with audit rows. The tests and docs track the behaviour. The main weaknesses are that the guard sits outside the write transaction (against the repo's own convention), that building the full app for the CLI looks heavier than needed, and that coverage of other entry writers such as transfer update or delete cannot be confirmed from the diff.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Period guard runs outside the write transaction, against the stated convention | `assertPeriodOpen(this.deps.repos.statements, input.accountId, input.occurredAt);
    return transaction(this.deps.db, () => {
      const created = this.deps.re` | CONVENTIONS.md section 5 says a check that decides whether a write may happen runs inside the same transaction as the write. The same pattern is used in update, delete, transfers create, payments settle and recurring materialize (`closedCovering` is called before `transaction(...)`). In one process with a synchronous driver nothing can interleave. A second process, such as the ops CLI or another worker, could close a statement between the check and the write. |
| P2 | Ops commands build the whole application to run two queries | `const app = buildApp({ db, logger: silentLogger });` | buildApp wires routes, the job queue and so on, which is a larger surface and possible side effects (job registration, timers) for a data-repair command. It also means `app.close()` may close the same db handle the outer CLI closes. The test works around this with a Proxy whose `close` is a no-op. A narrower construction of StatementService and the audit log would be safer. |
| nit | Extra audit action for skipped occurrences | `this.deps.audit.record({ actor, action: 'recurring-rule.skipped', entityType: 'recurring-rule', entityId: current.id, after: { occurredAt: current.nextRunOn, st` | The task did not ask for a new audit action. It is reasonable, but it is new observable behaviour and is not in the docs or covered by a test. |
| nit | Close now recomputes totals; no test pins it | `if (to === 'closed') {
        this.deps.repos.statements.setTotals(id, this.deps.repos.statements.totals(existing.accountId, existing.periodStart, existing.per` | This is needed so that a statement whose open period received entries after creation closes equal to its lines. It is mentioned in CONVENTIONS ('Closing recomputes the totals') but no test closes a statement whose totals had drifted while open. |
| nit | Test 'keeps a closed statement equal to its lines' asserts only the setup | `assert.equal(statement.closingCents, lines.at(-1)?.runningCents);` | The statement was closed with no writes afterwards, so it passes without exercising any guard. The refusal tests plus `verifyClosed` carry the real coverage. |

Acceptance points:

- met: Creating an entry dated inside a closed period (first and last day included) is refused with 409 period_closed and details statementId/periodStart/periodEnd (`assertPeriodOpen(this.deps.repos.statements, input.accountId, input.occurredAt);` in EntryService.create; guard uses `period_start <= ? AND period_end >= ?`; PeriodClosedError carries `{ statementId, periodStart, periodEnd }`; test 'refuses creating entries on the first and last day, accepts the days around and other accounts')
- met: Entry batch: one closed row and nothing of the batch is written (Test 'writes nothing of a batch with one closed row' (valid row 2024-06-02 first, closed row 2024-05-20 second, count unchanged). The batch code itself is not in the diff, so this relies on batch reusing create inside one transaction.)
- met: Update of an entry in a closed period, moving an entry in by date or account, and deleting such an entry are refused (`assertPeriodOpen(..., existing.accountId, existing.occurredAt);` and `assertPeriodOpen(..., input.accountId ?? existing.accountId, input.occurredAt ?? existing.occurredAt);` in update; `assertPeriodOpen(..., existing.accountId, existing.occurredAt);` in delete; test 'refuses update, move in, move out and delete of entries')
- met: A transfer dated in a closed period of either account is refused and nothing is written (`assertPeriodOpen(this.deps.repos.statements, from.id, input.occurredAt); assertPeriodOpen(this.deps.repos.statements, to.id, input.occurredAt);` before the balance check and the transaction; test asserts transfer and entry counts unchanged in both directions)
- met: Settling a payment whose paidOn falls in a closed period of its account is refused and the payment stays pending (`assertPeriodOpen(this.deps.repos.statements, payment.accountId, payment.paidOn);` before `transaction(...)`; test asserts status 'pending')
- met: Entries on other accounts, on days just outside the period and inside an open statement's period are still accepted (Tests accept 2024-04-30 and 2024-06-01, another account, and an open statement on another account)
- met: A closed statement's totals always equal its lines (Writes are guarded, and closing now runs `setTotals(id, totals(...))` inside the transaction; test 'keeps a closed statement equal to its lines')
- met: Recurring run: occurrence in a closed period is not created, the rule moves past it, counts reported as `skipped` and `entriesSkipped` (`if (closed) { const moved = this.deps.repos.recurringRules.advance(...)`; result `{ ruleId: id, created, skipped, nextRunOn }` and `{ asOf, rules: due.length, entriesCreated, entriesSkipped }`; test expects `{ created: 1, skipped: 1, nextRunOn: '2024-07-01' }`)
- met: Closing is allowed only once the period has ended (last day before today), else 409 invalid_transition and the statement stays open (`if (to === 'closed' && existing.periodEnd >= today) { throw new InvalidTransitionError(...) }` before the transaction; test checks status stays 'open', then closes after the clock moves)
- met: A closed statement cannot be deleted (409 invalid_transition); refresh of a closed statement stays refused (`if (existing.status === 'closed') { throw new InvalidTransitionError('Statement', existing.status, 'deleted'); }`; test asserts delete 409 and refresh 409)
- met: verify-statements prints { checked, stale } with the specified row shape, exit 1 when stale is non-empty, else 0 (`return result.stale.length > 0 ? 1 : 0;`; StaleStatement has statementId, accountId, periodStart, periodEnd, stored, computed; test 'verify reports the stale statement and exits 1')
- met: repair-statements rewrites stale totals, prints { checked, repaired }, exit 0, stays closed, one statement.repaired audit row with before/after, idempotent (repairClosed: `this.deps.audit.record({ actor, action: 'statement.repaired', ..., before, after, requestId: null })` in a single transaction; test checks one audit row with before 500 / after 750, a rerun repairs nothing and adds no row)
- met: Both commands listed in the ops help text (`'  verify-statements            list closed statements ...'` and `'  repair-statements ...'` in opsUsage; test 'lists the help text')
- met: Existing tests updated where they asserted old behaviour, docs kept in step, tests added for the four findings (recurring-rules.test.ts expectations gain `skipped: 0` / `entriesSkipped: 0`; invoice-lifecycle sets the clock before close; ERROR_CODES.md, CONVENTIONS.md, README.md and errorCatalogue updated; new period-closed.test.ts and ops/statements.test.ts)

Questions a reviewer would ask:

- Does the entry batch call the guarded create path inside one transaction? The batch code is not in the diff, so I cannot see how the all-or-nothing behaviour is achieved.
- Transfers import UpdateTransferInput. Are there transfer update or delete paths that move or remove the entries a transfer wrote? If so, are they guarded?
- Do any other paths write or remove entries (payment void or refund, invoice flows, account deletion cascades)? None of them is guarded in this diff.
- Why guard before the transaction instead of inside it, given the convention in CONVENTIONS.md section 5?
- Does `buildApp` in the ops CLI start any timers or register jobs, and does `app.close()` also close the db handle the CLI closes afterwards?
- Is the third argument of `recurringRules.advance` a last-run date? If so, is it intended to record a skipped occurrence as 'last run'?

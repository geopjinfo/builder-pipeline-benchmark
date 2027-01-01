# Run B-T40-s1

Arm B (plain) · task T40 (business-rule-audit) · seed 1 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 441/441 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 23 | record.json turns |
| Wall time (agent) | 8.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 46 / 20228 / 1543241 / 86463 | record.json tokens |
| Cost | $0.70 | record.json costUsd (harness transcript) |
| Diff | +401 −18 in 18 files | record.json diff |
| Scope | superset; extra files: README.md, src/modules/recurring-rules/jobs.ts, src/modules/statements/guard.ts, src/ops/statements.ts; forbidden touched: none; patch size ratio 2.62 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/recurring-rules.test.ts (14 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 22 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.70 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.53 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Freeze closed statement periods, guard closing and deletion, add statement verify/repair ops | record.json agentCommits |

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

Summary: The change covers all four findings with a shared guard applied to entry create, update and delete, transfer create, payment settlement and the recurring run. It adds the close and delete rules and the two ops commands with tests, and it keeps the docs in step. Remaining concerns are the recurring check outside its transaction, possibly unguarded transfer update and delete paths, and the batch route's guard, which cannot be confirmed from the diff.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Recurring period check runs outside the write transaction | ``const closed = findClosedPeriod(this.deps.repos, current.accountId, current.nextRunOn);
      rule = transaction(this.deps.db, () => {`` | CONVENTIONS.md (added in this change) says services call the guard inside the write's transaction, and the existing convention says a check that decides whether a write may happen runs in the same transaction. Here the lookup happens before the transaction opens. A statement closed by another process between the lookup and the insert would still receive the entry. The fix is to move the lookup into the transaction callback. |
| P2 | Transfer update and delete paths are not guarded | ``import type { CreateTransferInput, UpdateTransferInput } from './schema.js';` (only the create path gets `assertPeriodOpen`)` | The service evidently has an update path, and the diff guards only create. If transfer update or delete can change or remove the entries a transfer wrote, a closed period can still drift through them. This is outside the literal task text but within the intent of 'freezes its period'. The diff does not show whether the path exists or touches entries. |
| P2 | Closing now silently recomputes totals; the 409 can be preceded by other errors in transfers | ``if (to === 'closed') {
        this.deps.repos.statements.setTotals(id, this.deps.repos.statements.totals(existing.accountId, existing.periodStart, existing.pe` | This is a behaviour change beyond the four findings. It is defensible, since totals must equal lines at close, it is documented, and it has a test. It should be called out explicitly because the task says to keep everything else as it is. In transfers the period guard sits after the currency and funds checks, so a closed-period transfer can return 422 instead of 409 when both apply. |
| nit | Close and delete guards read state and the clock outside the transaction | ``if (existing.status === 'closed') {
      throw new InvalidTransitionError('Statement', existing.status, 'deleted');
    }`` | The check uses a row read before the transaction opens. This is harmless for a single-process synchronous SQLite setup, but it is inconsistent with the stated convention. |
| nit | Weak test for 'closed statement equals its lines' | ``await send('POST', '/entries', entry({ occurredAt: '2024-05-31' }));
    const statement = ...`` | The write is refused with 409 and the response is not asserted, so the test checks the same invariant the refusal tests already cover. |

Acceptance points:

- met: F1: creating an entry dated inside a closed period of its account is refused with 409 period_closed, details statementId/periodStart/periodEnd, both edge days included (`assertPeriodOpen(this.deps.repos, input.accountId, input.occurredAt);` in EntryService.create; `closedCovering` uses `period_start <= ? AND period_end >= ?`; PeriodClosedError details are `{ statementId, periodStart, periodEnd }`; test 'refuses creating an entry on either edge of the period and accepts the days just outside')
- met: F1: the entry batch writes nothing when one row is in a closed period (The batch code is not in the diff. Test 'writes nothing of a batch with one row in a closed period' exists and the hidden tests passed, so the batch presumably goes through the guarded create inside one transaction. This cannot be confirmed from the diff.)
- met: F1: any update of an entry in a closed period, and moving an entry into one by date or account, is refused (`assertPeriodOpen(this.deps.repos, existing.accountId, existing.occurredAt); assertPeriodOpen(this.deps.repos, input.accountId ?? existing.accountId, input.occurredAt ?? existing.occurredAt);` and test 'refuses moving an entry into a closed period by date or by account')
- met: F1: deleting an entry in a closed period is refused (`assertPeriodOpen(this.deps.repos, existing.accountId, existing.occurredAt);` in delete; test 'refuses updating or deleting an entry of a closed period')
- met: F1: a transfer dated in a closed period of either account is refused and nothing, not even the transfer, is written (`assertPeriodOpen(this.deps.repos, from.id, input.occurredAt); assertPeriodOpen(this.deps.repos, to.id, input.occurredAt);` inside the transaction before `transfers.create`; test 'refuses a transfer dated in a closed period of either account and writes nothing')
- met: F1: settling a payment whose paidOn falls in a closed period of its account is refused and the payment stays pending (`assertPeriodOpen(this.deps.repos, payment.accountId, payment.paidOn);` at the start of the settle transaction; test 'keeps a payment pending when its payment date is in a closed period')
- met: F1: other accounts, days just outside, and open statements' periods are accepted as before (Tests assert 201 for 2024-04-30, 2024-06-01, another account, and an open statement's period.)
- met: F2: a recurring occurrence in a closed period is not created, the rule still advances, and `skipped` / `entriesSkipped` are reported (`const entry = closed ? undefined : this.deps.repos.entries.create({...}); const advanced = ...advance(...)`; `return { ruleId: id, created, skipped, nextRunOn: rule.nextRunOn };`; `return { asOf, rules: due.length, entriesCreated, entriesSkipped };`; test 'skips a recurring occurrence in a closed period and moves the rule past it')
- met: F3: closing is allowed only once periodEnd is before today, otherwise 409 invalid_transition and the statement stays open (`if (to === 'closed' && existing.periodEnd >= this.deps.clock.now().toISOString().slice(0, 10)) { throw new InvalidTransitionError(...) }`; test 'refuses to close a statement before its period has ended' covers the last-day case and then advances the clock one day.)
- met: F3: a closed statement cannot be deleted (409 invalid_transition); refresh of a closed statement stays refused (`if (existing.status === 'closed') { throw new InvalidTransitionError('Statement', existing.status, 'deleted'); }`; test 'refuses to delete a closed statement'. The refresh code is untouched.)
- met: F4: verify-statements prints { checked, stale } with the stated row shape, exit 1 when stale is non-empty, else 0, and is listed in the help text (`return result.stale.length === 0 ? 0 : 1;`; `'  verify-statements            list closed statements ...'` in opsUsage; test 'lists the stale closed statements and exits 1')
- met: F4: repair-statements rewrites stale totals, prints { checked, repaired }, exits 0, keeps statements closed, writes one statement.repaired audit row per statement with before and after, and is idempotent (`app.audit.record({ actor: repairActor, action: 'statement.repaired', entityType: 'statement', entityId: row.statementId, before, after, requestId: null })`; test 'repairs once, audits the repair and leaves the statement closed' re-runs and checks the audit count is still 1.)
- met: Docs (error catalogue and conventions) kept in step; existing tests updated only where they asserted the old behaviour (ERROR_CODES.md adds `period_closed` and extends `invalid_transition`; CONVENTIONS.md section added; `errorCatalogue` gains `period_closed`; recurring-rules test expectations gain `skipped: 0` / `entriesSkipped: 0`; invoice-lifecycle sets the clock to 2024-07-01 before closing.)

Questions a reviewer would ask:

- Where does the entries batch route write rows, and does it go through the guarded EntryService.create inside a single transaction? Nothing in the diff shows that code.
- Do transfer update and delete exist, and do they create, change or remove entries? If so, why are they left unguarded?
- Are there other writers of entries, such as `ops import`, reconciliation adjustments, or account-level operations, that should be covered or are deliberately exempt?
- Is recomputing totals at close intended as part of F1/F3, or should totals stay as captured at statement creation?
- Why is the recurring-rule check done before the transaction rather than inside it?

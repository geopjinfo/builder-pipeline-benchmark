# Run E-plain-T40-s2

Arm E-plain (builder-pipeline-plain) · task T40 (business-rule-audit) · seed 2 · manifest 1ee39306c0a9dca0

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
| Turns | 23 | record.json turns |
| Wall time (agent) | 5.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 44 / 19232 / 1493216 / 86316 | record.json tokens |
| Cost | $0.69 | record.json costUsd (harness transcript) |
| Diff | +414 −26 in 17 files | record.json diff |
| Scope | superset; extra files: README.md, src/modules/recurring-rules/jobs.ts, src/modules/statements/period.ts; forbidden touched: none; patch size ratio 2.75 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/recurring-rules.test.ts (14 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 22 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.69 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.52 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: a single `assertPeriodOpen` guard sits inside the write transactions of entries, transfers and payment settlement, the recurring run skips and counts closed-period occurrences, closing and deleting are gated, and two idempotent ops commands verify and repair statements with audit rows. Tests and docs match the stated behaviour; the only open points are paths not visible in the diff (batch, other entry writers) and minor nits.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| nit | New audit action 'recurring-rule.skipped' is not asked for and not documented | ``const action = entry ? 'recurring-rule.materialized' : 'recurring-rule.skipped';`` | The audit row for a skipped occurrence is a reasonable trace, but the new action name is not mentioned in the docs or tests. Anyone filtering on audit actions would not know about it. |
| nit | Import and interface declarations run together in statements/service.ts | ``import type { StatementLine, StatementTotals } from './repository.js';
export interface StaleStatement {`` | The interface follows the import with no blank line. This is style only. |
| P2 | verify() recomputes totals one statement at a time | ``const computed = this.deps.repos.statements.totals(statement.accountId, statement.periodStart, statement.periodEnd);` inside `closed.flatMap(...)`` | This issues one totals query per closed statement, in the repair transaction as well. It is fine for an operator command, but it could hold the write lock for a while on a large production table. |
| P2 | Test coverage leaves update paths unexercised | **unanchored** | Neither the entries nor the transfers update path is tested for a patch that touches only memo or category on an entry in a closed period. The 'any update' rule is implemented, but only amount and date patches are asserted. |

Acceptance points:

- met: Create entry refused with 409 period_closed, details statementId/periodStart/periodEnd, first and last day included (`assertPeriodOpen(this.deps.repos, input.accountId, input.occurredAt);` in EntryService.create; `closedCovering` uses `period_start <= ? AND period_end >= ?`; PeriodClosedError details `{ statementId, periodStart, periodEnd }`; test 'refuses a new entry on the first and the last day and accepts the days around the period')
- met: Entry batch: one row in a closed period refuses and nothing of the batch is written (Test 'writes nothing of a batch with one row in the closed period' asserts 409 and an unchanged entry count. The batch code is not in the diff, so it is presumably covered through the create path; the hidden tests pass.)
- met: Any update of an entry in a closed period is refused; moving into a closed period by date or account is refused (`assertPeriodOpen(..., existing.accountId, existing.occurredAt);` and `assertPeriodOpen(..., input.accountId ?? existing.accountId, input.occurredAt ?? existing.occurredAt);`; tests 'refuses to change, move or delete an entry that sits in the period' and '...move an entry into the period by date or by account')
- met: Deleting an entry in a closed period is refused (`assertPeriodOpen(this.deps.repos, existing.accountId, existing.occurredAt);` in EntryService.delete; `assertClosed(await send('DELETE', ...))`)
- met: Transfer dated in a closed period of either account is refused and nothing is written (`assertPeriodOpen(this.deps.repos, input.fromAccountId, input.occurredAt); assertPeriodOpen(this.deps.repos, input.toAccountId, input.occurredAt);` before `transfers.create`, inside the transaction; test checks entry and transfer counts are unchanged)
- met: Settling a payment whose paidOn is in a closed period is refused and the payment stays pending (`assertPeriodOpen(this.deps.repos, payment.accountId, payment.paidOn);` inside the settle transaction; test asserts status 'pending' and an unchanged entry count)
- met: Other accounts, days just outside the period, and open statements are accepted as before (Tests accept 2024-04-30, 2024-06-01, another account, and an open statement's period)
- met: Recurring run skips an occurrence in a closed period, advances the rule, and reports `skipped` / `entriesSkipped` (`const closed = this.deps.repos.statements.closedCovering(current.accountId, current.nextRunOn);` then `advance(...)` runs either way; result `{ ruleId, created, skipped, nextRunOn }` and `{ asOf, rules, entriesCreated, entriesSkipped }`; tests assert both shapes)
- met: Close only once the period has ended, otherwise 409 invalid_transition and the statement stays open (`if (to === 'closed' && existing.periodEnd >= this.today()) { throw new InvalidTransitionError(...) }`; test covers the last day (refused) and the day after (accepted))
- met: A closed statement cannot be deleted (409 invalid_transition); refresh of a closed statement stays refused (`if (existing.status === 'closed') { throw new InvalidTransitionError('Statement', existing.status, 'deleted'); }`; test 'refuses to delete a closed statement and deletes an open one'. Refresh is untouched.)
- met: verify-statements prints { checked, stale } with the specified row shape; exit 1 when stale is non-empty, else 0 (`return repair || result.stale.length === 0 ? 0 : 1;`; the StaleStatement fields match the spec; test 'verifies: lists only the stale statement and exits 1')
- met: repair-statements rewrites the totals, prints { checked, repaired }, exits 0, keeps statements closed, writes one 'statement.repaired' audit row per repair with before/after, and is idempotent (`io.stdout(JSON.stringify(repair ? { checked: result.checked, repaired: result.stale } : result, null, 2) ...)`; `audit.record({ actor, action: 'statement.repaired', ..., before, after, requestId: null })`; test runs repair twice and asserts exactly 1 audit row and the statement still 'closed')
- met: Both commands are listed in the ops help text (`'  verify-statements            list stale closed statements as JSON; exit 1 when there are any'` and the repair line in opsUsage; test 'lists the commands in the help text')
- met: Existing tests updated where they asserted the old behaviour (recurring-rules.test.ts now expects `skipped: 0` and `entriesSkipped: 0`; invoice-lifecycle.test.ts adds `ctx.clock.set(new Date('2024-07-01T09:00:00.000Z'))` before the close)
- met: Documentation (error catalogue and conventions) kept in step; tests added for all four findings (ERROR_CODES.md adds the `period_closed` row and extends `invalid_transition`; CONVENTIONS.md adds the freeze, close and delete rules; errors.ts adds the catalogue entry; new tests in period-closed.test.ts and ops/statements.test.ts)

Questions a reviewer would ask:

- How does the entry batch route reach the write? Does it call EntryService.create inside one transaction, so a refused row rolls back the rest? The batch code is not in the diff.
- Do TransferService update or delete paths, or any other code that creates or removes entries (invoice or reconciliation adjustments, payment reversal), change entries without going through the guarded methods? If so, they can still drift a closed statement.
- Does buildApp({ db, logger }) in the ops CLI start any scheduler or background job that could run during verify or repair?
- Was the 'recurring-rule.skipped' audit action a deliberate addition? Should it be listed in the docs?

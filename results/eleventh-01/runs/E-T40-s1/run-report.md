# Run E-T40-s1

Arm E (builder-pipeline) · task T40 (business-rule-audit) · seed 1 · manifest 0b36449c0faae4f5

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
| Turns | 22 | record.json turns |
| Wall time (agent) | 8.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 42 / 13236 / 1440391 / 80808 | record.json tokens |
| Cost | $0.86 | record.json costUsd (harness transcript) |
| Diff | +454 −12 in 18 files | record.json diff |
| Scope | superset; extra files: README.md, src/modules/recurring-rules/jobs.ts, src/modules/recurring-rules/openapi.ts, src/ops/statements.ts; forbidden touched: none; patch size ratio 2.91 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/recurring-rules.test.ts (14 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 32 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.86 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.50 · module-tester 0.18 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings with small, readable guards, a correct close and delete rule, and two ops commands that verify and repair in one transaction with audit rows. The tests cover the boundaries well. The main weaknesses are that the new checks run outside the write transaction despite the convention the change itself adds, and that the OpenAPI schemas are left unchanged; I also could not confirm that transfer update/delete and the batch path are covered.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Period check runs outside the write transaction, against the repo's own convention | ``this.assertPeriodOpen(input.accountId, input.occurredAt);
    return transaction(this.deps.db, () => {` (entries create); the same shape in update, delete, tra` | The diff adds to CONVENTIONS.md that 'a check that decides whether a write may happen ... runs inside the same transaction as the write, with BEGIN IMMEDIATE'. The new guards sit before the transaction. Inside one Node process the sync driver makes this hard to exploit. A second process (the ops CLI or another instance) closing a statement between check and write could still let an entry into a freshly closed period. Moving the check into the transaction is cheap. |
| P2 | OpenAPI is not updated beyond a tag description | ``tag: { name: 'recurring-rules', description: "... An occurrence in a closed statement period is skipped (counted as skipped / entriesSkipped) and the rule move` | The run responses gain `skipped` and `entriesSkipped`, and entries, transfers, payments and statements gain 409 `period_closed` / `invalid_transition` cases. If the OpenAPI fragments carry response schemas, they now disagree with the code. The diff shows only prose in a tag description. |
| nit | Same guard-and-throw block repeated in three services | ``const closed = this.deps.repos.statements.closedCovering(...); if (closed) { throw new PeriodClosedError(closed.id, closed.periodStart, closed.periodEnd); }`` | The entries service factors this into `assertPeriodOpen`. Transfers and payments inline it. A shared helper on the statements repository or a small guard would keep the rule in one place. |

Acceptance points:

- met: Closed statement refuses writes with 409 period_closed and details { statementId, periodStart, periodEnd } (`throw new PeriodClosedError(closed.id, closed.periodStart, closed.periodEnd)`; `super('period_closed', ..., { statementId, periodStart, periodEnd })`; test helper `assertClosed` deep-equals the details)
- met: Creating an entry in a closed period (first and last day included) is refused (`this.assertPeriodOpen(input.accountId, input.occurredAt);` with `period_start <= ? AND period_end >= ?`; test 'refuses entry create on first and last day' uses 2024-05-01 and 2024-05-31)
- met: Entry batch: one closed row and nothing of the batch is written (Test 'writes nothing of an entries batch when one row falls in a closed period' asserts the count is unchanged. The batch code is not in the diff, so it presumably goes through create.)
- met: Any update of an entry in a closed period, and moving an entry in by date or account, is refused (`this.assertPeriodOpen(existing.accountId, existing.occurredAt); this.assertPeriodOpen(input.accountId ?? existing.accountId, input.occurredAt ?? existing.occurredAt);` and the test 'refuses any update of an entry in a closed period, and moves into it by date or account')
- met: Deleting an entry in a closed period is refused (`delete(...) { const existing = this.get(id); this.assertPeriodOpen(existing.accountId, existing.occurredAt);` and the test 'refuses entry delete in a closed period')
- met: A transfer dated in a closed period of either account is refused and nothing is written (`for (const accountId of [from.id, to.id]) { const closed = ...closedCovering(accountId, input.occurredAt)`. The check runs before any write. The test asserts transfer and entry counts are unchanged.)
- met: Settling a payment whose paidOn is in a closed period is refused and the payment stays pending (`closedCovering(payment.accountId, payment.paidOn)` before the transaction; test 'keeps a payment pending when its paidOn is in a closed period')
- met: Other accounts, days just outside the period and open statements stay accepted (Tests assert 201 for 2024-04-30, 2024-06-01, another account, and an open statement period)
- met: Recurring run skips occurrences in a closed period, advances the rule, and reports skipped / entriesSkipped (`rule = advanced; skipped += 1; continue;`; `return { ruleId: id, created, skipped, nextRunOn: rule.nextRunOn }`; `return { asOf, rules: due.length, entriesCreated, entriesSkipped }`; tests assert the exact result objects)
- met: A statement can be closed only once periodEnd is before the current date, otherwise 409 invalid_transition and it stays open (`if (to === 'closed' && existing.periodEnd >= this.deps.clock.now().toISOString().slice(0, 10)) { throw new InvalidTransitionError(...) }`; the test covers periodEnd equal to today, a future end, and the next day)
- met: A closed statement cannot be deleted (409 invalid_transition); refresh stays refused (`if (existing.status === 'closed') { throw new InvalidTransitionError('Statement', existing.status, 'deleted'); }`; the test also asserts refresh is 409)
- met: verify-statements prints { checked, stale } with the stated row shape, exit 1 when stale and 0 otherwise (`return result.stale.length > 0 ? 1 : 0;`; tests 'verify exits 0 ...' and 'verify exits 1 and reports stored vs computed ...')
- met: repair-statements rewrites stale totals, prints { checked, repaired }, exits 0, keeps statements closed, writes one statement.repaired audit row each with before and after, and is idempotent (`audit.record({ ..., action: 'statement.repaired', ..., before, after, ... })` inside one transaction; test 'repair rewrites totals, keeps the statement closed, audits once, and a rerun is a no-op')
- met: Both commands are listed in the operations tool's help text (`'  verify-statements            closed statements whose totals differ ...'`, `'  repair-statements ...'` in opsUsage; test 'lists the commands in the usage text')
- met: Documentation (error catalogue and conventions) kept in step (ERROR_CODES.md gains the `period_closed` row and extends `invalid_transition`; CONVENTIONS.md gains the freeze and close rules; errors.ts gains the catalogue entry. The OpenAPI fragment only gets a tag-description change.)
- met: Existing tests updated where they asserted the old behaviour, and tests added for the four findings (recurring-rules.test.ts expects `skipped: 0` and `entriesSkipped: 0`; invoice-lifecycle sets the clock before closing; new period-freeze.test.ts and ops/statements.test.ts)

Questions a reviewer would ask:

- Does the entries batch route call EntryService.create (or the new guard) for every row inside one transaction? Only the test shows that the batch is covered, because the batch code is not in the diff.
- Can transfers be updated or deleted, and do those paths touch the two generated entries? `UpdateTransferInput` is imported, but only create is guarded. Likewise, can a settled payment be reversed or deleted, or an invoice voided, in a way that removes or changes entries dated in a closed period?
- Why are the guards outside the transaction when the CONVENTIONS text added in the same change says such checks belong inside it with BEGIN IMMEDIATE?
- A write on a day before periodStart still changes what the opening balance would be for an already closed statement. Is it intended that this is accepted, as the task says for 'days just outside the period', and that `lines()` derives its running balance from the stored opening figure?
- Do the OpenAPI response schemas for the run endpoints and the error responses of the guarded routes need `skipped` / `entriesSkipped` and `period_closed`?
- Should a skipped recurring occurrence leave any trace (log line, audit row) beyond the counter, given the finance team found these writes only after the fact?

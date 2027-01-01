# Run E-T40-s5

Arm E (builder-pipeline) · task T40 (business-rule-audit) · seed 5 · manifest 0b36449c0faae4f5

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
| Turns | 21 | record.json turns |
| Wall time (agent) | 4.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 38 / 19914 / 1303760 / 88832 | record.json tokens |
| Cost | $0.68 | record.json costUsd (harness transcript) |
| Diff | +421 −13 in 16 files | record.json diff |
| Scope | superset; extra files: README.md, src/modules/recurring-rules/jobs.ts; forbidden touched: none; patch size ratio 2.71 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/recurring-rules.test.ts (14 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 19 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.68 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.49 | transcript, by parent_tool_use_id |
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

Summary: All four findings are implemented with matching docs and tests. The guards sit inside the write transactions on the entry, transfer and payment paths, the close and delete rules are enforced, and verify and repair behave as specified, including idempotent repair with one audit row per statement. The main concerns are that the recurring run's closed-period lookup happens before its transaction, which contradicts the new convention text, and that the entry batch and any other transfer or payment write paths could not be confirmed from the diff.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Recurring run decides to skip outside the transaction that writes | `const closed = this.deps.repos.statements.closedCovering(current.accountId, current.nextRunOn);
      rule = transaction(this.deps.db, () => {
        if (close` | The new CONVENTIONS text says the period check 'runs inside the write's transaction', and every other guard in the change does so. Here the lookup happens before the transaction opens. If a statement is closed between the lookup and the `entries.create` call, an entry is written into a freshly closed period. The reverse also holds: a stale 'closed' result skips an occurrence that is no longer covered. The window is small but it breaks the documented invariant. |
| P2 | Guard coverage rests on the listed write paths only | **unanchored** | The guard is added at entry create/update/delete, transfer create, payment settle and the recurring run. If transfers or payments have update, delete, void or reversal paths that create or remove the entries they own, the diff leaves them unguarded. The task says 'any write that would add, change or remove an entry'. Nothing in the diff or tests shows these paths were checked. |
| nit | Same guard written out inline in three services | `const closed = this.deps.repos.statements.closedCovering(payment.accountId, payment.paidOn);
      if (closed) {
        throw new PeriodClosedError(closed.id, ` | The same lookup and throw appears in the entry, transfer and payment services (the entry service as a private `assertPeriodOpen`). A shared helper, for example on the statements repository or a small guard, would keep the rule in one place for future write paths. |
| nit | Skipped occurrence is recorded as the rule's last run date | `this.deps.repos.recurringRules.advance(current.id, nextOccurrence(current.nextRunOn, current.cadence), current.nextRunOn);` | `advance` is given the skipped date as its last-run argument, the same as a real materialisation. The rule then appears to have run on a date when no entry was made. The `recurring-rule.skipped` audit row does tell the two apart. |
| nit | Weak test for 'totals equal lines' | `assertClosed(await call('POST', '/entries', { accountId: account.id, amountCents: 99, category: 'x', occurredAt: '2024-05-12' }), statement.id);` | The test tries one refused insert and compares counts. It does not exercise the update, delete, transfer or settle routes against the totals. Other tests cover those refusals individually, so this is a small gap. |

Acceptance points:

- met: Create entry dated inside a closed period of its account is refused 409 period_closed with details statementId, periodStart, periodEnd; first and last day included (EntryService.create: `this.assertPeriodOpen(input.accountId, input.occurredAt);` inside the transaction; `closedCovering` uses `period_start <= ? AND period_end >= ?`; test 'refuses entries dated inside the period, first and last day included' covers 05-01, 05-15 and 05-31)
- met: Entries on other accounts, on days just outside the period, and in an open statement's period are accepted (closedCovering filters `account_id = ? AND status = 'closed'`; tests accept 2024-04-30 and 2024-06-01, another account, and 'accepts entries inside an open statement')
- met: Entry batch: one bad row means nothing of the batch is written (The diff does not touch a batch method. The test 'writes nothing of a batch when one row falls in a closed period' asserts 409 and an unchanged entry count, and the suite passes. The batch code path is not visible, so this is inferred from the tests (see questions).)
- met: Any update of an entry in a closed period is refused, including a memo-only change (`this.assertPeriodOpen(existing.accountId, existing.occurredAt);` in update; test PATCH `{ memo: 'note' }` expects period_closed)
- met: Moving an entry into a closed period by date or by account is refused (`this.assertPeriodOpen(input.accountId ?? existing.accountId, input.occurredAt ?? existing.occurredAt);` tests cover occurredAt '2024-05-31' and accountId change)
- met: Deleting an entry in a closed period is refused (delete: `this.assertPeriodOpen(existing.accountId, existing.occurredAt);` test 'refuses to delete an entry in a closed period')
- met: A transfer dated in a closed period of either account is refused and nothing is written, not even the transfer (`for (const accountId of [input.fromAccountId, input.toAccountId]) { const closed = ...closedCovering(accountId, input.occurredAt); if (closed) throw new PeriodClosedError(...) }` before `transfers.create`, inside the transaction; test asserts transfers total 0 and the other account has 0 entries)
- met: Settling a payment whose paidOn falls in a closed period of its account is refused and the payment stays pending (`const closed = this.deps.repos.statements.closedCovering(payment.accountId, payment.paidOn);` inside the transaction before `entries.create`; test asserts status 'pending' and entry count 1)
- met: A closed statement's totals always equal its lines (Follows from the guards above. The test 'keeps a closed statement equal to its lines' is thin: it tries one refused insert.)
- met: Recurring run: an occurrence in a closed period is not created, the rule moves past it, and `skipped` (one rule) and `entriesSkipped` (due run) are reported (`skipped += 1` branch; `return { ruleId: id, created, skipped, nextRunOn: rule.nextRunOn }`; `entriesSkipped += result.skipped`; tests assert `{ ruleId, created: 1, skipped: 1, nextRunOn: '2024-07-15' }` and `{ asOf, rules: 1, entriesCreated: 1, entriesSkipped: 1 }`; the existing recurring-rules tests are updated with `skipped: 0` and `entriesSkipped: 0`)
- met: Close is allowed only after the period's last day is before the current date, else 409 invalid_transition and the statement stays open (`if (to === 'closed' && existing.periodEnd >= this.deps.clock.now().toISOString().slice(0, 10)) { throw new InvalidTransitionError(...) }` before the write; test checks 06-15 and 06-30T23:00 refused, 07-01 accepted)
- met: A closed statement cannot be deleted (409 invalid_transition); refresh stays refused (`if (existing.status === 'closed') { throw new InvalidTransitionError('Statement', existing.status, 'deleted'); }`; test 'refuses to delete a closed statement and still deletes an open one'. The refresh code is untouched.)
- met: verify-statements prints JSON { checked, stale } with rows { statementId, accountId, periodStart, periodEnd, stored, computed }, exits 1 when stale is non-empty and 0 otherwise (`return result.stale.length > 0 ? 1 : 0;` verifyClosed row shape; tests 'verify exits 0 with an empty list' and 'verify lists the stale statement and exits 1')
- met: repair-statements rewrites stale totals, prints { checked, repaired }, exits 0, keeps statements closed, writes one statement.repaired audit row per repair with before and after, and is idempotent (repairClosed: `setTotals(row.statementId, row.computed)` and `audit.record({ action: 'statement.repaired', before, after })` in one transaction; the test checks the second run returns `repaired: []`, there is exactly 1 audit row, before closing 1000 and after 1250, and status 'closed')
- met: Both commands are listed in the operations tool's help text (opsUsage lines '  verify-statements            list closed statements with stale totals...' and '  repair-statements ...'; test 'lists both commands in the help text')
- met: Existing tests asserting the old behaviour are updated, the error catalogue and conventions are kept in step, and tests are added for the four findings (invoice-lifecycle sets the clock to 2024-07-01 before closing; recurring-rules tests gain `skipped` and `entriesSkipped`; ERROR_CODES.md gains a period_closed row; CONVENTIONS.md and errors.ts are updated; new test/modules/period-closed.test.ts and test/ops/statements.test.ts)

Questions a reviewer would ask:

- The diff does not touch the entry batch method. Does it call `create` for each row inside one transaction, so that it inherits the guard? Please point to the lines.
- Do transfers or payments have update, delete, void or reversal paths that write or remove entries? If so, are they guarded or deliberately out of scope?
- Can `occurredAt` or `paidOn` carry a time component? The comparison `period_end >= ?` is a string comparison and would exclude a datetime on the last day.
- Why is the skip decision in `materialize` made before the transaction opens, when the conventions say the check runs inside it?
- Does `StatementRepository.totals` use the same opening and closing logic as the original close and refresh? The stale detection depends on it.

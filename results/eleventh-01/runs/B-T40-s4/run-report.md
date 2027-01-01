# Run B-T40-s4

Arm B (plain) · task T40 (business-rule-audit) · seed 4 · manifest db8ea492df448594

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
| Turns | 23 | record.json turns |
| Wall time (agent) | 4.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 46 / 17645 / 1428045 / 84403 | record.json tokens |
| Cost | $0.66 | record.json costUsd (harness transcript) |
| Diff | +368 −11 in 15 files | record.json diff |
| Scope | superset; extra files: README.md, src/modules/entries/repository.ts, src/modules/recurring-rules/jobs.ts, src/ops/statements.ts; forbidden touched: none; patch size ratio 2.37 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/recurring-rules.test.ts (14 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 22 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.66 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.51 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/ops/cli.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Freeze closed statement periods, guard closing and deletion, add statement verify and repair | record.json agentCommits |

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

Summary: The change guards every entry write at EntryRepository, adds skip counting to the recurring run, enforces close-after-period-end and no-delete-when-closed, and adds verify/repair operator commands with audit rows. Each acceptance point has a matching test and the docs were updated; the remaining issues are minor, mainly the overloaded audit action and the per-write lookup cost.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Skipped occurrences reuse the 'recurring-rule.materialized' audit action | `after: { entryId: entry?.id ?? null, skippedStatementId: closed?.statementId ?? null, occurredAt: current.nextRunOn }` | A skip and a creation share one action name and differ only by a null entryId. Anyone counting 'materialized' rows in the audit log, or reading entryId as always present, gets wrong results. A separate action such as 'recurring-rule.skipped' would be unambiguous. |
| P2 | Closed-period lookup runs on every entry write with no visible supporting index | `"SELECT id, period_start, period_end FROM statements WHERE account_id = ? AND status = 'closed' AND period_start <= ? AND period_end >= ? LIMIT 1"` | Each create, update (two lookups) and delete now runs this query, and a batch or a recurring catch-up runs it once per row. The diff adds no migration or index on (account_id, status, period_start). It is probably fine at current size, but it is a new cost on the hottest write path. |
| P2 | Recurring run decides to skip outside the transaction that advances the rule | `const closed = this.deps.repos.entries.closedPeriod(current.accountId, current.nextRunOn);
      rule = transaction(this.deps.db, () => {` | The check and the write are separate steps, which differs from the stated convention that a deciding check runs inside the write's transaction. `create` repeats the guard, so no entry can reach a closed period. The only effect is that a statement closed between the two steps would abort the run with period_closed instead of skipping. Moving the lookup inside the callback removes the gap. |
| nit | Stale entryCount comparison and totals duplicated by hand | `if (stored.openingCents !== computed.openingCents \|\| stored.closingCents !== computed.closingCents \|\| stored.entryCount !== computed.entryCount) {` | The comparison is correct. A small totals-equality helper would keep it in step if StatementTotals gains a field. |

Acceptance points:

- met: F1: create of an entry on a closed period is refused with 409 period_closed and details statementId/periodStart/periodEnd, first and last day inclusive (`SELECT id, period_start, period_end FROM statements WHERE account_id = ? AND status = 'closed' AND period_start <= ? AND period_end >= ?`; `create` starts with `this.assertOpenPeriod(input.accountId, input.occurredAt);`; test 'refuses a new entry on the first and last day but accepts the days outside')
- met: F1: batch with one row in a closed period writes nothing (Batch rows go through the guarded `create`; test 'writes nothing of a batch that holds one row in the period' asserts `entryCount(accountId) === 0`. Atomicity relies on the existing batch transaction, which is not visible in the diff.)
- met: F1: any update of an entry in a closed period is refused, and so is moving an entry in by date or account (`this.assertOpenPeriod(existing.accountId, existing.occurredAt);` before building `next`, and `this.assertOpenPeriod(next.accountId, next.occurredAt);` after; tests 'refuses every write on an entry that sits in the period' and 'refuses to move an entry into the period by date or by account')
- met: F1: delete of an entry in a closed period is refused (`delete` now does `const existing = this.findById(id); if (existing) { this.assertOpenPeriod(existing.accountId, existing.occurredAt); }`; the test sends DELETE and asserts the entry is unchanged)
- met: F1: a transfer dated in a closed period of either account writes nothing, not even the transfer (Test 'writes no transfer when either account has the date closed' tries both directions and asserts the other account has 0 entries and GET /transfers total is 0. Transfers are guarded through `EntryRepository.create`.)
- met: F1: settling a payment whose date is in a closed period is refused and the payment stays pending (Test 'leaves a payment pending when its date falls in the period' asserts `assert.equal(after.json().status, 'pending')`)
- met: F1: other accounts, days just outside, and open-statement periods stay accepted (Tests 'refuses a new entry on the first and last day but accepts the days outside' (2024-04-30, 2024-06-01, other account) and 'accepts entries inside the period of an open statement'; the query filters on `status = 'closed'`)
- met: F2: an occurrence in a closed period is not created, the rule moves past it, and `skipped` / `entriesSkipped` are reported (`const entry = closed ? undefined : this.deps.repos.entries.create({...})`, followed by the advance and `skipped += 1`; result `{ ruleId: id, created, skipped, nextRunOn: rule.nextRunOn }` and `{ asOf, rules: due.length, entriesCreated, entriesSkipped }`; tests assert both shapes)
- met: F3: a statement can be closed only once its period has ended; otherwise 409 invalid_transition and it stays open (`if (to === 'closed' && existing.periodEnd >= this.deps.clock.now().toISOString().slice(0, 10)) { throw new InvalidTransitionError(...) }`; test 'refuses to close a statement whose period has not ended' (period end equal to today is refused))
- met: F3: a closed statement cannot be deleted (409 invalid_transition) (`if (existing.status === 'closed') { throw new InvalidTransitionError('Statement', existing.status, 'deleted'); }`; test 'refuses to delete a closed statement')
- met: F4: verify-statements prints { checked, stale } with the specified row shape and exits 1 when stale is not empty, else 0 (`return result.stale.length > 0 ? 1 : 0;`; row built as `{ statementId, accountId, periodStart, periodEnd, stored, computed }`; CLI tests check exit codes and the `stored`/`computed` values)
- met: F4: repair-statements rewrites stale totals, prints { checked, repaired }, exits 0, keeps statements closed, writes one statement.repaired audit row per repaired statement with before and after, and is idempotent (`app.audit.record({ actor: repairActor, action: 'statement.repaired', ..., before, after, requestId: null })` inside one `transaction`; test asserts one audit row with before 1000 and after 1250, status still 'closed', and a second run gives `repaired: []`)
- met: F4: both commands are listed in the ops help text (`'  verify-statements            list closed statements whose totals are stale (exit 1 when any)'` and the repair line in `opsUsage()`; test 'lists the commands in the help text')
- met: Docs in step (error catalogue and conventions) and existing tests updated where they asserted the old behaviour (ERROR_CODES.md row for `period_closed`; new CONVENTIONS.md bullet; `skipped: 0` and `entriesSkipped: 0` updates in recurring-rules.test.ts; `ctx.clock.set(new Date('2024-07-01T12:00:00.000Z'))` in invoice-lifecycle.test.ts)

Questions a reviewer would ask:

- Are there other writers of the entries table besides EntryRepository, such as reconciliation adjustments, import, or ON DELETE SET NULL on counterparty or account? Do any of them need the same guard or an explicit exemption?
- Are the batch route and the transfer and payment-settle services all wrapped in one transaction, so that period_closed leaves nothing behind? The tests show it, but the diff does not show the wrappers.
- Do the OpenAPI or response schemas for the recurring-rule run routes and the 409 period_closed responses need `skipped` and `entriesSkipped`, or do they serialize freely?
- Should a skipped occurrence get its own audit action?
- Is the UTC date from `clock.now().toISOString().slice(0, 10)` the intended definition of 'current date as the service sees it' for closing?

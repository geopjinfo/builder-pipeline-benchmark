# Run E-plain-T40-s1

Arm E-plain (builder-pipeline-plain) · task T40 (business-rule-audit) · seed 1 · manifest 1ee39306c0a9dca0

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
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 19 | record.json turns |
| Wall time (agent) | 3.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 36 / 16227 / 1098053 / 76572 | record.json tokens |
| Cost | $0.58 | record.json costUsd (harness transcript) |
| Diff | +400 −27 in 15 files | record.json diff |
| Scope | superset; extra files: README.md, src/modules/entries/repository.ts, src/modules/recurring-rules/jobs.ts, src/modules/statements/closed-period.ts, src/ops/statements.ts; forbidden touched: none; patch size ratio 2.67 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/recurring-rules.test.ts (14 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 18 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.58 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.42 | transcript, by parent_tool_use_id |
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

Summary: The change guards every entry write path in EntryRepository, skips and counts recurring occurrences in closed periods, enforces the close and delete rules, and adds verify and repair commands with audit rows. All of this is covered by direct tests and matching docs. The main open concern is whether closing refreshes totals before freezing them, plus the lack of any record of skipped occurrences.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Closing does not recompute the totals it freezes | `return transaction(this.deps.db, () => {
      const updated = this.deps.repos.statements.setStatus(id, to, to === 'closed' ? this.deps.clock.now().toISOString(` | The task wants a closed statement's totals to equal its lines. The transition only flips the status and does not refresh the stored totals. A statement created early, with entries added to its period while it was open and then closed without a refresh, would be closed already stale. verify-statements would then report it. The diff does not show whether setStatus or the route refreshes first, so this needs confirming. |
| P2 | A skipped recurring occurrence leaves no trace | `if (entry) {
        this.deps.audit.record({ actor, action: 'recurring-rule.materialized', ... });
      }` | When an occurrence is skipped the rule's nextRunOn advances, but no audit row or log line says which date was dropped. Only the aggregate count survives, and only in the run result. For a finance team chasing missing rent entries, the dropped dates cannot be recovered afterwards. |
| nit | Closed-period lookup runs twice on the non-skipped path | `const closed = findClosedPeriod(this.deps.db, current.accountId, current.nextRunOn);
      const entry = closed ? undefined : this.deps.repos.entries.create({` | create() calls assertPeriodOpen again with the same arguments. It is harmless and keeps the repository guard as the single enforcement point, but it is a redundant query per occurrence. |

Acceptance points:

- met: Creating an entry dated inside a closed period of its account is refused with 409 period_closed, details statementId/periodStart/periodEnd, first and last day included (create(): `assertPeriodOpen(this.db, input.accountId, input.occurredAt);`. findClosedPeriod uses `period_start <= ? AND period_end >= ?`. PeriodClosedError passes `period` as details. Test 'refuses a new entry on the first and last day and accepts the days just outside'.)
- met: Entry batch: one row in a closed period and nothing of the batch is written (The batch goes through the guarded create(), and the test 'writes nothing of a batch with one row in the period' checks that only the original entry remains. The diff does not show the batch route, so the all-or-nothing behaviour rests on it running in one transaction.)
- met: Any update of an entry in a closed period, and moving an entry in by date or account, is refused (update(): `assertPeriodOpen(this.db, existing.accountId, existing.occurredAt); assertPeriodOpen(this.db, input.accountId ?? existing.accountId, input.occurredAt ?? existing.occurredAt);`. Test 'refuses to change, move into, move out of and delete entries of the period'.)
- met: Deleting an entry in a closed period is refused (delete(): `if (existing) { assertPeriodOpen(this.db, existing.accountId, existing.occurredAt); }`)
- met: A transfer dated in a closed period of either account is refused and nothing is written, not even the transfer (Test 'refuses a transfer on either side and writes nothing, not even the transfer' checks both directions, `pagination.total, 0` and no entries on the other account. The transfer service is not in the diff, so it must reach EntryRepository.create inside its transaction.)
- met: Settling a payment whose payment date is in a closed period is refused and the payment stays pending (Test 'keeps a payment pending when its payment date is in the period' asserts `period_closed`, status 'pending' and one entry.)
- met: Entries on other accounts, outside the period, and in an open statement's period are still accepted (Tests 'refuses a new entry on the first and last day and accepts the days just outside' and 'accepts entries on other accounts and inside an open statement'. The query filters on `status = 'closed'` and the account.)
- met: Recurring run skips an occurrence in a closed period, advances the rule, and reports `skipped` / `entriesSkipped` (`const entry = closed ? undefined : this.deps.repos.entries.create({...}); const advanced = ...advance(...)`. `return { ruleId: id, created, skipped, nextRunOn: rule.nextRunOn }`. `return { asOf, rules: due.length, entriesCreated, entriesSkipped }`. Tests 'skips a recurring occurrence in the period, moves past it and counts it' and 'reports skipped entries on the due run'.)
- met: A statement closes only after its period has ended, otherwise 409 invalid_transition and it stays open (`if (to === 'closed' && existing.periodEnd >= this.deps.clock.now().toISOString().slice(0, 10)) { throw new InvalidTransitionError(...) }`. Test 'refuses to close before the period has ended and keeps the statement open'.)
- met: A closed statement cannot be deleted (409 invalid_transition); refresh of a closed statement stays refused (delete(): `if (existing.status === 'closed') { throw new InvalidTransitionError('Statement', 'closed', 'deleted'); }`. The refresh path is untouched.)
- met: verify-statements prints { checked, stale } with the specified row shape, exit 1 when stale is non-empty and 0 otherwise, and is listed in the help text (`return result.stale.length === 0 ? 0 : 1;`. opsUsage lists both commands. Tests 'verifies clean statements...', 'reports a stale statement with exit 1' and 'lists the commands in the help text'.)
- met: repair-statements rewrites stale totals, prints { checked, repaired }, exits 0, keeps statements closed, writes one statement.repaired audit row with before and after, and is idempotent (`audit.record({ ..., action: 'statement.repaired', entityType: 'statement', entityId: statement.id, before: statement, after })`. The loop only records rows for stale statements. The test asserts one audit row, before closingCents 1000, after 1500 with status 'closed', and an empty second run with the audit count still 1.)
- met: Existing tests updated where they asserted the old behaviour; documentation (error catalogue, conventions) kept in step; tests added for all four findings (invoice-lifecycle sets the clock before close. recurring-rules tests gain `skipped: 0` and `entriesSkipped: 0`. ERROR_CODES.md gains `period_closed`. CONVENTIONS.md and README are updated. New tests are in period-closed.test.ts and cli.test.ts.)

Questions a reviewer would ask:

- Does the close transition (or the route) refresh the statement totals before freezing them? If not, can a statement be closed already stale?
- Do the batch route, transfer service and payment settle all run the entry writes inside one transaction, so the thrown PeriodClosedError rolls back the transfer row and the earlier batch rows? The tests suggest it, but the diff does not show those files.
- Are there other paths that remove or rewrite entries (account deletion cascades, transfer or payment deletion or void, the import command) that bypass EntryRepository and so the guard?
- Is the UTC date from `clock.now().toISOString().slice(0, 10)` the intended meaning of 'current date as the service sees it', as opposed to a configured business timezone?
- Should a skipped recurring occurrence be recorded anywhere, such as an audit row or a log line, so the dropped dates can be recovered?

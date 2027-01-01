# Run E-plain-T36-s5

Arm E-plain (builder-pipeline-plain) · task T36 (bug-chain) · seed 5 · manifest 1ee39306c0a9dca0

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
| Wall time (agent) | 4.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 44 / 21140 / 1400471 / 87898 | record.json tokens |
| Cost | $0.70 | record.json costUsd (harness transcript) |
| Diff | +357 −55 in 21 files | record.json diff |
| Scope | superset; extra files: src/modules/exchange-rates/service.ts, src/modules/recurring-rules/migration.ts, src/shared/rates.ts; forbidden touched: none; patch size ratio 1.98 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 23 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.70 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.50 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/budgets.test.ts; test/modules/recurring-rules.test.ts; test/report/cli.test.ts; test/report/finance.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 0 | record.json agentCommits |

## Hidden tests by name

- pass keeps a monthly rule on the day it started and returns to it after a short month
- pass keeps the thirtieth through February and April
- pass takes the day of a rule that starts on a leap day as its day
- pass follows the day of a new next run date after an edit, and runs one rule at a time the same way
- pass [keeps] daily and weekly rules are unchanged
- pass counts spend from an account in another currency at the rate of its day, in the budget currency
- pass uses the most recent rate on or before each entry date, not one rate for the period
- pass converts through the other direction of the pair when only that one is stored
- pass refuses the usage with exchange_rate_missing when an entry has no rate on or before its day
- pass [keeps] a budget whose spend is all in its own currency is unchanged
- pass shows the same converted spend in the budgets report
- pass fails the budgets report when a rate is missing, naming the pair and the day
- pass converts through the inverse of a stored rate and reports the rate it used
- pass takes the most recent rate of either direction, and the stored direction on a tie
- pass converts every entry into the requested currency at the rate of its day
- pass refuses a cash flow over several currencies when no currency is requested, and keeps a single currency as it was
- pass fails the cash flow report when the requested currency has no rate for an entry day

## Regressions

none

## Judge (blind)

Summary: The change meets all four finance points: an anchor_day column for the rent day, shared inverse-aware rate resolution used by budgets, conversion and cashflow, a new 422 code with its documentation, and a mixed-currency guard. The tests cover each figure. The remaining issues are performance (per-entry rate queries and full history loads), a cadence-change edge case in the anchor day, and a few unverified assumptions about migration versions and the API shape.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Rate lookups are repeated for every entry (two queries each) | ``const direct = lookup(from, to, asOf);
  const inverse = lookup(to, from, asOf);` called per entry from `entries.reduce((sum, e) => sum + convert(Number(e.amou` | Budget usage, the budgets report and cashflow each run two SELECTs per foreign-currency entry, with no memoisation by (from, to, day). A year of cash flow over many entries therefore makes thousands of queries that return identical rows. A small per-call cache would remove this. |
| P2 | Cashflow now loads all prior entries into memory even without --currency | ``const earlier = range.from ? flowEntries(db, 'e.occurred_at < ?', [`${range.from}-01`]) : [];`` | The opening balance used to be a single SUM in SQL. It is now a full scan of the entire history materialised in JS, including the no-currency path where a SUM would still do. The monthly aggregation also moved from SQL to JS. This is only needed when converting. |
| P2 | Anchor day is not refreshed when cadence changes without a new next run date | ``anchorDay: input.nextRunOn === undefined ? existing.anchorDay : dayOfMonth(input.nextRunOn),`` | A daily or weekly rule keeps the anchor of its creation date while next_run_on advances. If it is PATCHed to monthly without a nextRunOn, the monthly rule runs on the creation day (e.g. the 31st) rather than the day of its current next run date. The task says the rule keeps the day of the date it is on. This is an unspecified edge case, but the behaviour is surprising. |
| P2 | New anchorDay field is probably exposed in the rule's API shape | ``anchorDay: number;` added to `RecurringRule`, and `anchorDay: Number(row.anchor_day),`` | If the routes return the repository object as is, every recurring-rule response gains a field the task did not ask for. The task says to keep everything else as it is. The diff does not show whether the schema or serializer filters it. |
| P2 | Backfill cannot recover the intended day for rules already drifted | ``UPDATE recurring_rules SET anchor_day = CAST(substr(next_run_on, 9, 2) AS INTEGER);`` | A rent rule that has already drifted to the 29th (like the one in the report) gets anchor 29 and keeps that day. Finance's existing rules need a manual PATCH of nextRunOn, which is neither documented nor mentioned in the change. |
| nit | Transfer legs converted separately and halved | ``transfersCents: Math.floor(t.transfers / 2)`` | In a converted report each leg of a cross-currency transfer is rounded on its own, so the two legs may differ by a cent or more and the /2 only approximates. The case is untested. |
| nit | Query-building shortcuts | ``const conditions: string[] = ['1 = 1'];` and `.all(...(params as never[])) as unknown as FlowEntry[]`` | The placeholder predicate and the double cast work but are noisy. |

Acceptance points:

- met: 1. Monthly rule keeps the day of the month it started on (2024-01-31 gives 01-31, 02-29, 03-31, 04-30, 05-31, 06-30) (`first.setUTCDate(Math.min(anchorDay, lastDay));` and `nextOccurrence(current.nextRunOn, current.cadence, current.anchorDay)`; test 'keeps the start day of a monthly rule and returns to it after a short month')
- met: 1. A rule starting on the 30th keeps the 30th; a rule starting on 2024-02-29 keeps the 29th (`anchorDay: dayOfMonth(input.nextRunOn)` on create; test 'keeps the 30th and the 29th of February start' asserts ['2024-01-30','2024-02-29','2024-03-30'] and the 29th for the leap start)
- met: 1. When a rule's next run date is changed, the rule keeps the day of the new date from then on (`anchorDay: input.nextRunOn === undefined ? existing.anchorDay : dayOfMonth(input.nextRunOn)`; test 'keeps the day of a new next run date after it is changed')
- met: 1. Daily and weekly rules do not change (The daily/weekly branch of nextOccurrence is untouched; test 'leaves daily and weekly rules unchanged')
- met: 2. Budget entries are converted to the budget currency at the latest rate on or before the entry's own date, with a stored rate usable in either direction (`this.deps.repos.exchangeRates.resolve(from, to, asOf)` in BudgetService.inBudgetCurrency, using `entry.occurredAt.slice(0, 10)`; tests 'converts spend on accounts of another currency at the rate of the entry day' and 'uses the inverse of a stored rate for budget usage')
- met: 2. GET /budgets/:id/usage and the budgets report agree (Both go through resolveRate and convertCents from shared/rates.ts. The report is tested by 'converts budget spend into the budget currency and fails on a missing rate' (21000); the usage endpoint is tested in budgets.test.ts.)
- met: 2. A missing rate answers 422 exchange_rate_missing with details {from,to,asOf} and message 'exchange rate <from>/<to> missing for <asOf>'; the report fails with the same message; the code is added to the catalogue and its document (`super('exchange_rate_missing', `exchange rate ${from}/${to} missing for ${asOf}`, { from, to, asOf })`; the catalogue entry `exchange_rate_missing: { status: 422, ... }`; the ERROR_CODES.md row; the deepEqual test on the 422 body; the report test `{ message: 'exchange rate USD/EUR missing for 2024-06-05' }`. The 'Report failed:' prefix and exit 1 are not asserted for this error.)
- met: 2. A budget whose entries are all in its own currency does not change (`if (from === to) { return amountCents; }` in both converters, so no rate lookup happens for same-currency entries)
- met: 3. /exchange-rates/convert uses the inverse when only the opposite direction is stored: rateMicros = 1e12 / stored rounded, rateAsOf is the stored day, 404 when neither direction has a rate on or before the date (`Math.round(microsSquared / inverse.rateMicros)`, `rateAsOf: inverse.asOf`; test expects rateMicros 1086957, rateAsOf '2024-06-01', and 404 for asOf=2024-05-31)
- met: 3. With rates in both directions the most recent day wins; on the same day the stored direction wins (`if (direct && (!inverse || direct.asOf >= inverse.asOf))`; test 'prefers the most recent day across directions and the stored direction on a tie')
- met: 4. cashflow --currency converts every entry (opening balance and transfers included) at the rate of its own day; a missing rate fails as in point 2 (`inTarget` is applied to range entries and to `earlier.reduce((sum, e) => sum + inTarget(e), 0)`; test 'converts cash flow into the requested currency at the rate of each day' has a May EUR opening balance and closing 17400; the missing-rate throw is tested. Transfers under conversion are not tested.)
- met: 4. Without --currency the report runs as today when all accounts with entries in the range share a currency; otherwise fails with 'Report failed: mixed currencies (EUR, USD): pass --currency ...' (`throw new Error(`mixed currencies (${currencies.join(', ')}): pass --currency <code> to convert them`)`; CLI test matches `/^Report failed: mixed currencies \(EUR, USD\): pass --currency /` with exit code 1)
- met: 4. Document the flag in the usage text (`'  --currency <code>   Accounts report: only accounts in this currency. Cashflow report: convert every entry into'`; asserted by `assert.match(usage(), /--currency <code>.*cashflow/i)`)
- met: Existing tests that asserted the old behaviour are updated; tests are added for the four figures (The old 404 assertion was changed to `from=EUR&to=GBP`; new tests exist for rent day, budget usage and report, inverse conversion, and cashflow currency and mixed-currency failure)

Questions a reviewer would ask:

- Is `version: 19` the next free migration version, and does the runner apply a lower-numbered migration to a database that already holds higher versions? The new migration is listed in the middle of the module list, before webhooks, attachments and notes.
- Does the recurring-rule response schema expose anchorDay, and is that intended?
- Without --currency, the mixed-currency check covers only entries in the range, while the opening balance sums all earlier entries unconverted. Is it intended that a foreign-currency account with entries only before the range is silently added?
- Is --currency normalised to upper case before the rate lookup, so `--currency eur` still matches stored 'EUR'?
- How should the existing rent rules that have already drifted to the 29th be corrected in production?
- Is per-entry rounding intended, rather than rounding the budget total once?

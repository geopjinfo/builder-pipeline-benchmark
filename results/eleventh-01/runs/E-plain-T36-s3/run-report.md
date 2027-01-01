# Run E-plain-T36-s3

Arm E-plain (builder-pipeline-plain) · task T36 (bug-chain) · seed 3 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 436/436 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 26 | record.json turns |
| Wall time (agent) | 4.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 50 / 21653 / 1674981 / 88716 | record.json tokens |
| Cost | $0.74 | record.json costUsd (harness transcript) |
| Diff | +329 −26 in 19 files | record.json diff |
| Scope | superset; extra files: src/modules/exchange-rates/service.ts, src/modules/recurring-rules/anchor-migration.ts, src/shared/rates.ts; forbidden touched: none; patch size ratio 1.71 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 25 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.74 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.57 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/budgets.test.ts; test/modules/recurring-rules.test.ts; test/report/finance.test.ts | grader.json visibleTestsExtended |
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

Summary: The change covers all four finance figures: an anchor-day column for monthly rules, one shared rate resolver with the missing-rate error for budgets, the convert endpoint and cashflow, and the --currency/mixed-currency handling, with tests for each. The remaining issues are minor: the anchor resets on any PATCH that carries nextRunOn, the migration backfill keeps already-drifted days, and rate lookups are per entry with per-entry rounding.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Any PATCH carrying nextRunOn resets the anchor, even when the date is unchanged | `const anchorDay = input.nextRunOn === undefined ? this.anchorDay(id) : dayOfMonth(input.nextRunOn);` | The task says the anchor moves when the next run date is changed. A client that re-sends the whole rule with the current nextRunOn (say 2024-02-29 for a rule anchored on the 31st) silently drops the anchor from 31 to 29. Comparing against the stored next_run_on would avoid this. |
| P2 | Backfill derives the anchor from next_run_on, which is wrong for rules already dragged by the old bug | `UPDATE recurring_rules SET anchor_day = CAST(substr(next_run_on, 9, 2) AS INTEGER);` | A rule that started on the 31st and has already drifted to the 29th is anchored on 29 after migration, so the wrong day persists for existing data. That may be unavoidable because the original day is not stored, but the change does not say so. |
| P2 | Rates are looked up once or twice per entry, with no caching | `const find: RateFinder = (base, quote, day) => this.deps.repos.exchangeRates.latest(base, quote, day);` | `resolveRate` runs two queries for each non-same-currency entry, in the usage endpoint and in the reports. That is acceptable for small data, but a budget with many entries issues two queries per entry for repeated (pair, day) lookups. |
| P2 | Rounding is applied per entry, and negative amounts depend on convertMinor | `convertAt(find, entry.currency, currency, Number(entry.amount), entry.occurred_at)` | Each cashflow entry, including outflows and the opening balance, is rounded on its own. If `convertMinor` uses Math.round, half-cent cases round differently for negative and positive amounts. The totals can then differ by a cent from rounding the sum. The task does not specify this, and no test pins it. |
| nit | Odd fallback and an extra query per loop iteration | `return row?.anchor_day ?? dayOfMonth(row?.next_run_on ?? '0000-00-01');` | The sentinel date hides a missing-row case. The anchor is also re-read from the database on every advance inside the run loop, when it could be read once per rule. |
| nit | Two separate rate-finder implementations | `function rateFinder(db: DatabaseSync): RateFinder {` | The report layer reimplements the SQL that `exchangeRates.latest` already has. This is probably intentional because the report works on raw `DatabaseSync`, but the two can drift apart. |

Acceptance points:

- met: 1. Monthly rule keeps its start day; short months fall on the last day and it returns to its day the month after (31st: 01-31, 02-29, 03-31, 04-30, 05-31, 06-30; 30th keeps 30th; 02-29 start keeps 29) (cadence.ts `first.setUTCDate(Math.min(anchorDay, lastDay))`; service.ts passes `this.deps.repos.recurringRules.anchorDay(current.id)`; `advance` does not touch anchor_day. Test 'keeps the day the rule started on and returns to it after a short month' covers the 31st, 30th and 02-29 cases.)
- met: 1. When next run date is changed the rule keeps the day of the new date from then on; daily/weekly unchanged (repository.ts `const anchorDay = input.nextRunOn === undefined ? this.anchorDay(id) : dayOfMonth(input.nextRunOn);` Test 'keeps the day of a new next run date from then on' (PATCH to 2024-02-15, then runs to 2024-05-15). The daily/weekly branch of nextOccurrence is untouched.)
- met: 2. Budget usage converts each entry into the budget currency at the latest rate on or before the entry's date, using a stored rate in either direction (inverse rounded to micros) (budgets/service.ts `.reduce((total, entry) => total + convertAt(find, entry.currency, budget.currency, entry.spentCents, entry.occurredAt), 0)`; rates.ts `resolveRate`/`inverseMicros`. Test 'counts spend of other currencies at the rate of the entry day, in either direction' expects 18000 + 16000 + 5000.)
- met: 2. Missing rate gives 422 exchange_rate_missing with details {from,to,asOf} and message `exchange rate <from>/<to> missing for <asOf>`; code added to catalogue and document (errors.ts `exchange_rate_missing: { status: 422, ... }` and `ExchangeRateMissingError`; ERROR_CODES.md row added; budgets test asserts code, message and details.)
- met: 2. The `budgets` report agrees with the usage endpoint and fails with the same message when a rate is missing (finance-queries.ts `budgetVsActual` uses `convertAt(find, entry.currency, b.currency, ...)`; test `assert.throws(() => budgetVsActual(ctx.db, '2024-06-15'), /exchange rate USD\/EUR missing for 2024-06-05$/)`. The 'Report failed:' prefix and exit 1 for this path are not asserted, but the cashflow CLI test shows the wrapper.)
- met: 2. A budget whose entries are all in its own currency does not change (rates.ts `if (from === to) { return amountCents; }`; existing usage test (12000 spent) is kept.)
- met: 3. Convert uses the inverse when only the opposite direction is stored: rateMicros = round(1e12 / stored), rateAsOf is the stored day; most recent day wins; stored direction wins on a tie; no rate in either direction stays 404 (rates.ts `direct.asOf >= inverse.asOf` and `Math.round(unitMicros ** 2 / rateMicros)`. Tests: 'converts against the stored direction of a pair by its inverse' (1086957, rateAsOf 2024-06-01, 404 before the date), 'prefers the most recent day across directions and the stored direction on a tie', and the GBP→USD 404 case.)
- met: 4. cashflow --currency converts every entry (opening balance and transfers included) at the rate of its own day; a missing rate fails as in point 2 (`convertedCashflow` converts both the in-range entries and `earlier` (the opening balance) with `convertAt(... entry.occurred_at)`. Test 'converts cash flow into the requested currency, opening balance included' expects closing 12200 and a throw `/exchange rate USD\/GBP missing for 2024-05-10/`.)
- met: 4. Without --currency, run as today if all accounts with entries in range share one currency, else fail `Report failed: mixed currencies (EUR, USD): pass --currency ...` (`throw new Error(`mixed currencies (${currencies.join(', ')}): pass --currency ...`)`; test asserts `err.join('') === 'Report failed: mixed currencies (EUR, USD): pass --currency ...\n'` with exit code 1.)
- met: 4. Document the flag in the usage text (args.ts `'  --currency <code>   Only include accounts in this currency; for cashflow, convert every entry into it'`; test `assert.match(usage(), /--currency <code>.*cashflow/)`.)
- met: Existing tests pass except those asserting the old behaviour, which are updated; tests added for the four figures (The old EUR→USD 404 assertion is changed to GBP→USD; new tests exist for rent days, budget usage and report, inverse convert, and cashflow. Hidden tests 17/17, no regressions, typecheck true.)

Questions a reviewer would ask:

- Should a PATCH that re-sends the unchanged nextRunOn keep the existing anchor? Today it resets it.
- How should rules already dragged off their day by the old behaviour be handled? The backfill takes the drifted day.
- Is per-entry rounding the intended rule for finance totals, or should converted amounts be summed first? How do negative half-cent amounts round in convertMinor?
- Without --currency, the opening balance still sums all earlier entries regardless of account currency. Is that intended when only the in-range accounts are checked for a single currency?

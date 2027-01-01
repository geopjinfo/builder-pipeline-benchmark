# Run B-T36-s2

Arm B (plain) · task T36 (bug-chain) · seed 2 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 438/438 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 23 | record.json turns |
| Wall time (agent) | 6.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 44 / 19132 / 1298452 / 75522 | record.json tokens |
| Cost | $0.62 | record.json costUsd (harness transcript) |
| Diff | +316 −50 in 21 files | record.json diff |
| Scope | superset; extra files: src/modules/budgets/spend.ts, src/modules/exchange-rates/service.ts, src/modules/recurring-rules/migration.ts; forbidden touched: none; patch size ratio 1.76 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 13 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 22 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.62 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.46 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/budgets.test.ts; test/modules/recurring-rules.test.ts; test/report/cli.test.ts; test/report/finance.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Fix monthly rule day, budget and cashflow currency conversion, inverse rates | record.json agentCommits |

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

Summary: The change meets all four reported figures: it adds the anchor day, converts per entry at the rate of its own day with inverse lookup, adds the new error code and documents the flag, and it comes with tests for each. The remaining risks are minor: existing already-advanced rules keep the wrong day, the opening balance goes unchecked for mixed currencies without --currency, and the JS reclassification may change how NULL categories count.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Backfill cannot recover the true anchor of rules that already ran with the old clamping | `UPDATE recurring_rules SET anchor_day = CAST(substr(next_run_on, 9, 2) AS INTEGER);` | A rule such as the rent rule, started on the 31st, currently has next_run_on 2024-07-29 in the data. It gets anchor 29 and keeps producing the 29th. The migration fixes new and edited rules but not the reported rent rule unless someone re-sets its next run date. Nothing in the change says so. |
| P2 | Opening balance is not checked for mixed currencies when --currency is absent | `const target = currency ?? singleCurrency(entries);
...
let closing = earlier.reduce((total, entry) => total + (currency === undefined ? Number(entry.amount_cen` | Only in-range entries are checked. If the in-range accounts are all EUR but earlier entries sit on a USD account, the opening balance silently adds USD cents to EUR. This matches the literal wording of the task ('entries in the range'), but it leaves the mixed-currency figure the task wants to remove in the closing balance. |
| P2 | Cash flow classification moved from SQL to JS and may treat a NULL category differently | `if (entry.category === 'transfer') row.transferAbs += Math.abs(amount);
    else if (amount > 0) row.inflow += amount;
    else if (amount < 0) row.outflow -= a` | The old SQL used `category <> 'transfer' AND amount_cents > 0`. A NULL category would be excluded from inflow and outflow but included in net. If entries.category is nullable, the new code counts such entries in inflow or outflow. That would be a quiet change to figures the task said to keep. |
| nit | Hard-coded migration version and possibly dead repository method | `version: 19,
  name: 'add_recurring_rules_anchor_day',` | The version is hard-coded and appended after the recurring-rules migration in the array. If another module's migration has a higher version and sits earlier in the list, the order is wrong. ExchangeRateService no longer calls `exchangeRates.latest`; if nothing else does, it is now dead code. |
| nit | Cash flow loads all entries into memory and halves converted transfer legs | `return [...flow.keys()].sort().map((month) => {
 ... transfersCents: Math.floor(row.transferAbs / 2)` | Aggregation moved from SQL GROUP BY to JS over every entry, including the opening-balance set. For transfers between accounts of different currencies the two converted legs differ, so the halved sum is an average rather than a transfer amount. |

Acceptance points:

- met: 1. Monthly rule keeps its start day, clamped in short months (2024-01-31 start yields 01-31, 02-29, 03-31, 04-30, 05-31, 06-30) (nextOccurrence(date, cadence, anchorDay = dayOfMonth(date)) uses `first.setUTCDate(Math.min(anchorDay, lastDay))`; run-due passes the stored anchor: `nextOccurrence(current.nextRunOn, current.cadence, anchorDay)`. Test 'keeps the start day of a monthly rule, clamped in short months'.)
- met: 1. A rule starting on the 30th keeps the 30th; a rule starting 2024-02-29 keeps the 29th (Test 'keeps the 30th and the 29th of a leap day start' asserts ['2024-01-30','2024-02-29','2024-03-30'] and ['2024-02-29','2024-03-29','2024-04-29','2024-05-29']. Create stores `dayOfMonth(recurringRule.nextRunOn)`.)
- met: 1. Changing the next run date makes the rule keep the day of the new date (`const anchorDay = input.nextRunOn === undefined ? this.anchorDay(id) : dayOfMonth(input.nextRunOn);` Test 'keeps the day of a changed next run date'.)
- met: 1. Daily and weekly rules do not change (The daily/weekly branch of nextOccurrence is untouched; the anchor is only read in the monthly branch.)
- met: 2. Budget spend is converted into the budget currency at the latest rate on or before the entry's own date, in either direction, inverse rounded to micros (convertedSpend joins accounts and calls `convert(Number(row.amount_cents), row.currency, currency, row.day)`. resolveRate uses `Math.round(1_000_000_000_000 / stored.rateMicros)`. Test 'converts spend into the budget currency at the rate of each entry day' (18000 + 10000 + 1000).)
- met: 2. GET /budgets/:id/usage and the budgets report agree (BudgetRepository.spent and budgetVsActual both call `convertedSpend(...)`.)
- met: 2. A missing rate gives 422 exchange_rate_missing with details {from,to,asOf} and message 'exchange rate <from>/<to> missing for <asOf>'; the report fails with the same message (ExchangeRateMissingError: `super('exchange_rate_missing', `exchange rate ${from}/${to} missing for ${asOf}`, { from, to, asOf })`. Budgets route test asserts status 422, code, message and details. Finance test asserts the thrown message for budgetVsActual. The CLI 'Report failed:' path is not tested for this case, only for mixed currencies.)
- met: 2. The code is added to the error catalogue and its document; same-currency budgets are unchanged (errors.ts `exchange_rate_missing: { status: 422, ... }`; docs/ERROR_CODES.md row added. `if (from === to) return amountCents;` in centsConverter.)
- met: 3. Convert uses the inverse (1e12 / stored micros, rounded), rateAsOf is the stored day; the most recent day wins; the stored direction wins a same-day tie; no rate in either direction stays 404 (resolveRate: `if (direct && (!stored || direct.rateAsOf >= stored.rateAsOf)) return direct;`. The service still throws NotFoundError when resolveRate returns undefined. Test 'converts in the inverse direction and prefers the most recent day, then the stored direction'; the old 404 assertion was moved to GBP/USD.)
- met: 4. cashflow --currency converts every entry (opening balance and transfers included) at the rate of its own day; a missing rate fails as in point 2 (`earlier.reduce((total, entry) => total + (currency === undefined ? ... : toTarget(entry)), 0)`; monthlyFlow(entries, toTarget); test 'converts every cash flow entry at the rate of its own day...' and `assert.throws(() => cashflow(ctx.db, {}, 'EUR'), /exchange rate USD\/EUR missing for 2024-05-10/)`.)
- met: 4. Without --currency: unchanged if all accounts with entries in range share a currency, otherwise 'Report failed: mixed currencies (EUR, USD): pass --currency ...' (singleCurrency throws `mixed currencies (${currencies.join(', ')}): pass --currency <code> to convert them` (sorted). CLI test asserts `/^Report failed: mixed currencies \(EUR, USD\): pass --currency/`.)
- met: 4. Document the flag in the usage text (args.ts: '--currency <code>   Accounts report: only this currency. Cashflow report: convert every entry into this currency'; test 'documents the cashflow use of --currency in the usage'.)
- met: Existing tests keep passing except where they assert the old behaviour; tests added for the four figures (Hidden tests 17/17 passed, 0 regressions, typecheck true. The old EUR→USD 404 assertion was changed to GBP→USD. New tests cover recurring rules, budgets usage, budgets report, convert and cashflow.)

Questions a reviewer would ask:

- How should rules that have already advanced under the old clamping (the real rent rule at next_run_on 2024-07-29) get the right anchor? Is a manual PATCH of nextRunOn the intended route?
- Is entries.category nullable? If so, was the change in how NULL-category entries count in inflow and outflow intended?
- Should the opening balance also fail on mixed currencies when --currency is absent, or only the in-range entries as the task literally says?
- Is migration version 19 the next free version, and does the order of moduleMigrations matter for versioning?
- Is ExchangeRateRepository.latest still used anywhere after the service switched to resolveRate?

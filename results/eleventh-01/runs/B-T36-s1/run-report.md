# Run B-T36-s1

Arm B (plain) · task T36 (bug-chain) · seed 1 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 437/437 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 24 | record.json turns |
| Wall time (agent) | 8.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 44 / 19514 / 1371498 / 83758 | record.json tokens |
| Cost | $0.67 | record.json costUsd (harness transcript) |
| Diff | +328 −58 in 20 files | record.json diff |
| Scope | superset; extra files: src/modules/budgets/spent.ts, src/modules/exchange-rates/service.ts, src/modules/recurring-rules/migration.ts; forbidden touched: none; patch size ratio 1.86 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 23 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.67 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.49 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/budgets.test.ts; test/modules/recurring-rules.test.ts; test/report/finance.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Fix rent day, budget and cash flow currency conversion, inverse rates | record.json agentCommits |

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

Summary: The change meets all four points: it adds a persisted anchor day for monthly rules, a shared bidirectional rate lookup and converter reused by budget usage, the budgets report, convert and cashflow, and the new error code in the catalogue and docs. The tests assert the exact dates, amounts, messages and exit codes. The remaining issues are minor: the mixed-currency check also counts pre-range entries, cash flow now aggregates in JS, and negative half-cent rounding is asymmetric.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Mixed-currency check also counts entries before the range | `const converter = cashflowConverter(db, [...before, ...entries], currency);` | The task says the report runs as today when every account with entries in the range has one currency. Pre-range entries (the opening balance) are included in the check. A USD-only history before --from with EUR-only entries in range now fails instead of running. Failing is arguably safer, since the opening balance would otherwise be summed across currencies, but it goes beyond the stated rule and no test covers it. |
| P2 | Cash flow now loads every entry into memory and looks up rates per currency and day | `const entries = cashflowEntries(db, conditions.join(' AND '), params);
const before = range.from ? cashflowEntries(db, 'e.occurred_at < ?', [`${range.from}-01`]` | The SQL aggregates (SUM/GROUP BY) were replaced by row-level JS, including for the unchanged single-currency path. On a large ledger this costs memory and time. Converting with a currency also issues up to two queries per distinct (currency, day). Acceptable for a CLI report, but a regression in cost for the case that did not need to change. |
| P2 | Rounding is asymmetric for negative amounts | `return Math.round((amountCents * rateMicros) / 1_000_000);` | Budget spend and cash-flow outflows are converted as negative cents, and Math.round sends exact halves toward +infinity (-2.5 → -2, 2.5 → 3). Spend on exact half-cent conversions is therefore under-counted by a cent compared with converting the magnitude. The task does not define the rounding. The same formula already existed in convert, but the new paths apply it to negative sums. |
| nit | Rate lookup duplicates the repository query and leaves the old method possibly unused | `function latestStored(db: Database, base: string, quote: string, asOf: string): RateRow \| undefined {
  return queryOne<RateRow>(db, 'SELECT as_of, rate_micros` | The service no longer calls `repos.exchangeRates.latest(...)` and issues raw SQL from lookup.ts instead. The repository method may now be dead code, and the query lives in two places. |
| nit | No test that an update without nextRunOn keeps the stored anchor day | `input.nextRunOn === undefined ? this.anchorDay(id) : dayOfMonth(input.nextRunOn),` | The test only covers the PATCH that sets nextRunOn. Preserving the anchor across other edits (memo, amount) is the path an accidental reset would break, and it is not asserted. |

Acceptance points:

- met: 1. Monthly rule keeps its start day, clamps to the last day of a short month and returns to its day the month after (31st: 01-31, 02-29, 03-31, 04-30, 05-31, 06-30) (cadence.ts: `first.setUTCDate(Math.min(anchorDay, lastDay))`; materialize passes the stored `anchorDay`. Test 'keeps the start day of a monthly rule across short months' asserts the exact six dates.)
- met: 1. A rule starting on the 30th keeps the 30th; a rule starting on 2024-02-29 keeps the 29th (Same test: `runDates('monthly', '2024-01-30', '2024-03-31')` gives ['2024-01-30','2024-02-29','2024-03-30'] and `runDates('monthly', '2024-02-29', '2024-04-30')` gives ['2024-02-29','2024-03-29','2024-04-29'].)
- met: 1. Changing the next run date makes the rule keep the day of the new date (repository.ts update: `input.nextRunOn === undefined ? this.anchorDay(id) : dayOfMonth(input.nextRunOn)`. Test 'keeps the day of a new next run date from then on' ends at nextRunOn '2024-05-15'.)
- met: 1. Daily and weekly rules do not change (The daily/weekly branch of nextOccurrence is untouched in the diff. Existing tests still pass.)
- met: 2. Budget entries are converted into the budget currency at the latest rate on or before each entry's date, using either stored direction with an inverse rounded to micros (spent.ts: `converter.convert(Number(row.amount_cents), row.currency, row.occurred_at)` goes through `findRate`, which falls back to `Math.round(1_000_000_000_000 / Number(inverse.rate_micros))`. Tests 'converts spend on other-currency accounts at the rate of the entry day' and 'uses an inverse rate...'.)
- met: 2. GET /budgets/:id/usage and the budgets report agree (Both call `spentInCurrency`: budgets/service.ts `spentInCurrency(this.deps.db, category.name, window, budget.currency)` and finance-queries.ts `spentInCurrency(db, b.category, window, b.currency)`.)
- met: 2. A missing rate gives 422 exchange_rate_missing with details { from, to, asOf } and the message `exchange rate <from>/<to> missing for <asOf>`; the report fails with `Report failed: ...` and exit 1 (`ExchangeRateMissingError` carries the message and details. Budget test uses deepEqual on code, message and details. Report test: `result.err === 'Report failed: exchange rate USD/EUR missing for 2024-06-05\n'` with code 1.)
- met: 2. Code added to the error catalogue and its document (errors.ts `exchange_rate_missing: { status: 422, ... }` and a docs/ERROR_CODES.md row `| `exchange_rate_missing` | 422 | ... | `{ from, to, asOf }` |`.)
- met: 2. A budget whose entries are all in its own currency does not change (CurrencyConverter.convert: `if (currency === this.target) { return amountCents; }`. Existing budget tests pass.)
- met: 3. Convert uses the inverse of a stored opposite-direction rate (1e12 / micros rounded, rateAsOf is the stored day) (Test 'uses a stored rate in the other direction as its inverse' expects rateMicros 1086957 and rateAsOf '2024-06-01'.)
- met: 3. The most recent day wins across directions; on the same day the stored direction wins; no rate in either direction stays 404 (findRate: `direct && (!inverse || direct.as_of >= inverse.as_of)`. Test 'prefers the most recent day across directions and the stored direction on the same day'. The old 404 test was moved to EUR/GBP, with an added 404 for a date before the rate.)
- met: 4. cashflow --currency converts every entry, including opening balance and transfers, at its own day's rate; a missing rate fails as in point 2 (`before` entries and `entries` all go through `amountOf` → `converter.convert(...)`. Tests 'converts cash flow into the requested currency...' and 'fails cash flow on a missing rate...'.)
- met: 4. Without --currency the report runs as today when the currencies agree, and otherwise fails with `Report failed: mixed currencies (EUR, USD): pass --currency ...` (finance-queries.ts: throw new Error(`mixed currencies (${currencies.join(', ')}): pass --currency <code> to convert them`). Test matches /^Report failed: mixed currencies \(EUR, USD\): pass --currency /. The same-currency range case exits 0.)
- met: 4. Document the flag in the usage text (args.ts: `'  cashflow      ... (--currency)'` and `'  --currency <code>   Accounts: only this currency. Cashflow: convert every entry into it at its day\'s rate'`.)
- met: Existing tests keep passing; tests asserting old behaviour are updated; tests added for the four figures (17/17 hidden tests passed with 0 regressions. The only edited existing assertion is the EUR→USD 404 in exchange-rates.test.ts. New tests cover rent dates, budget usage, budget report, convert and cashflow.)

Questions a reviewer would ask:

- The migration backfills `anchor_day` from the current `next_run_on`. Any existing monthly rule that has already drifted (for example the rent rule now at 2024-06-29) will anchor on the drifted day, not its original 31st. Is that intended, or should those rules be corrected separately?
- Should the mixed-currency check without --currency look only at accounts with entries in the range, as the task reads, or also at the opening-balance entries as implemented?
- Is `ExchangeRateRepository.latest` still used anywhere? If not, should it be removed so there is one lookup path?
- Does `--currency` for cashflow normalise case (eur vs EUR)? A lowercase code would not match account currencies and would report a missing rate.

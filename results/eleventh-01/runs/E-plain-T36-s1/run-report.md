# Run E-plain-T36-s1

Arm E-plain (builder-pipeline-plain) · task T36 (bug-chain) · seed 1 · manifest 1ee39306c0a9dca0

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
| Turns | 22 | record.json turns |
| Wall time (agent) | 4.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 44 / 18263 / 1271109 / 75508 | record.json tokens |
| Cost | $0.61 | record.json costUsd (harness transcript) |
| Diff | +330 −50 in 20 files | record.json diff |
| Scope | superset; extra files: src/modules/exchange-rates/service.ts, src/modules/recurring-rules/migration.ts, src/shared/rates.ts; forbidden touched: none; patch size ratio 1.83 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 21 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.61 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.45 | transcript, by parent_tool_use_id |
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

Summary: The change meets all four reported figures: the anchor-day column for monthly rules, per-entry rate conversion in budgets and cashflow through a shared `rates.ts`, inverse-rate lookup for conversions, and the new 422 code with its docs and tests. The remaining issues are minor: the opening balance is handled loosely when `--currency` is absent, the anchor can go stale on a cadence switch, and there is a per-entry double query.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Opening balance is converted, or fails on a missing rate, even when `--currency` is absent and the range has a single currency | ``const target = reportCurrency(entries, currency);
  const convert = (entry: CashflowEntry): number => (target ? convertCents(...) : Number(entry.amount));
  co` | The mixed-currency check only looks at entries inside the range. Suppose the in-range entries are all EUR but earlier entries are USD. Without `--currency`, the opening balance is silently converted into EUR if rates exist, which is not 'as today'. If rates are missing, the report fails with `exchange_rate_missing` instead of the specified mixed-currency message. If the range holds no entries, `target` is undefined and nothing is checked. The spec wording ('accounts with entries in the range') allows this reading, but the behaviour is unspecified here and untested. |
| P2 | Stale anchor day when the cadence changes to monthly without changing the next run date | ``input.nextRunOn === undefined ? this.anchorDay(id) : dayOfMonth(next.nextRunOn)`` | `anchor_day` is set at creation and never follows `advance()`. A daily or weekly rule created on the 5th that has since advanced to the 21st keeps anchor 5 when PATCHed to `monthly` without a new `nextRunOn`. Its next monthly run then lands on the 5th, where before the change it would have kept the 21st. This is an unlikely path, but the stored anchor can disagree with the rule's actual run day. |
| P2 | Backfill derives the anchor from an already-advanced date | ``UPDATE recurring_rules SET anchor_day = CAST(substr(next_run_on, 9, 2) AS INTEGER);`` | A monthly rule that started on the 31st and is currently at 2024-04-29 (the old bug's output) is backfilled with anchor 29 and will keep drifting. Only `created_at` or the first entry could recover the original day. The limitation is unavoidable if the original day is not stored, but it should be stated. The migration version `19` is also hard-coded, and a collision with another migration cannot be ruled out from the diff. |
| P2 | Two uncached, unprepared-per-call rate queries for every entry | ``const direct = db.prepare(latestSql).get(from, to, asOf) ...;
  const inverse = db.prepare(latestSql).get(to, from, asOf) ...;`` | Each converted entry compiles the statement twice and runs two queries, and cashflow also converts every earlier entry for the opening balance. This is N+1 on report and usage paths over a growing entries table. Preparing the statement once and caching the rate per (from, to, day) would be cheap. |
| nit | New cli tests are nested inside the existing `describe` with broken indentation | ``+describe('cashflow currencies', () => {` placed before the closing `});` of 'report cli'` | The nesting looks accidental and the formatting is inconsistent. |
| nit | Currency code from `--currency` is used as given | ``return { kind: 'cashflow', meta, rows: cashflow(db, range, options.currency) };`` | If the option is not upper-cased by `parseArgs`, `--currency eur` is treated as a different currency and fails with a confusing missing-rate message. |

Acceptance points:

- met: 1. Monthly rule keeps its start day, clamps in short months and returns to its day afterwards (31st: 01-31, 02-29, 03-31, 04-30, 05-31, 06-30) (`first.setUTCDate(Math.min(anchorDay, lastDay));` with `anchorDay` read once in `materialize` and stored in the new `anchor_day` column. Test 'returns a monthly rule to its day after a short month' asserts the exact six dates.)
- met: 1. A rule starting on the 30th keeps the 30th; a rule starting on 2024-02-29 keeps the 29th (Test 'keeps the 30th and the 29th of a leap day start': ['2024-01-30','2024-02-29','2024-03-30'] and ['2024-02-29','2024-03-29','2024-04-29']. `anchor_day` is set from `dayOfMonth(recurringRule.nextRunOn)` on insert.)
- met: 1. When the next run date is changed, the rule keeps the day of the new date (`input.nextRunOn === undefined ? this.anchorDay(id) : dayOfMonth(next.nextRunOn)`. Test 'keeps the day of a changed next run date' expects nextRunOn 2024-06-15 after PATCH to 2024-03-15.)
- met: 1. Daily and weekly rules unchanged (The daily/weekly branch of `nextOccurrence` is untouched. Test 'leaves daily and weekly rules as they were'.)
- met: 2. Budget spend is converted into the budget currency at the latest rate on or before each entry's own date, using either direction of the pair, with the inverse rounded to micros (`spentInCurrency` joins `accounts` and calls `convertCents(db, row.amount, row.currency, currency, row.day)`. `findRate` falls back to `Math.round(1_000_000_000_000 / Number(inverse.rate_micros))`. Budget test: a stored EUR→USD rate of 1.25 turns -20000 USD into 16000 EUR.)
- met: 2. `GET /budgets/:id/usage` and the `budgets` report agree (Both `BudgetRepository.spent` and `budgetVsActual` delegate to the shared `spentInCurrency`.)
- met: 2. A missing rate gives 422 `exchange_rate_missing` with details {from,to,asOf} and message `exchange rate <from>/<to> missing for <asOf>`; the report fails with the same message; the code is added to the catalogue and its document (`ExchangeRateMissingError` and the `errorCatalogue` entry. The `docs/ERROR_CODES.md` row. The budgets test asserts 422, the message and the details. The finance test asserts `'exchange rate USD/EUR missing for 2024-06-05'`. The CLI test asserts `'Report failed: exchange rate EUR/USD missing for 2024-05-12\n'`.)
- met: 2. A budget whose entries are all in its own currency is unchanged (`convertCents` returns `cents` when `from === to`.)
- met: 3. Convert endpoint uses the inverse of a stored rate: rateMicros = 1e12 / stored, rounded; rateAsOf is the day of the stored rate (`findRate` returns `{ rateMicros: Math.round(1_000_000_000_000 / ...), rateAsOf: inverse.as_of }`. The service now returns `rateAsOf: rate.rateAsOf`. Test 'converts in the other direction...' expects rateMicros 1086957, rateAsOf '2024-06-01', convertedCents 10870.)
- met: 3. With rates in both directions the most recent day wins; on the same day the stored direction wins; no rate in either direction stays 404 (`direct.as_of >= inverse.as_of` picks direct on a tie. Test 'prefers the most recent day across both directions and the stored direction on a tie'. The 404 case is asserted for asOf 2024-05-31 and for the EUR/GBP pair.)
- met: 4. Cashflow with `--currency` converts every entry, including the opening balance and transfers, at its own day's rate; a missing rate fails like point 2 (`convert(entry)` is applied to `before` (opening) and to all entries, transfers included. The finance test checks the closing balance of 12000 with `{ from: '2024-06' }` and the missing-rate message for GBP. The CLI test covers the failure output.)
- met: 4. Without `--currency`, run as today when all accounts with entries in the range share a currency, otherwise fail with `Report failed: mixed currencies (EUR, USD): pass --currency ...` (`reportCurrency` throws `mixed currencies (${currencies.join(', ')}): pass --currency <code> to report in one currency`. The CLI test matches `/^Report failed: mixed currencies \(EUR, USD\): pass --currency/`. The opening balance does not behave 'as today' in one edge case; see the findings.)
- met: 4. Document the flag in the usage text (`'  --currency <code>   Accounts report: only accounts in this currency. Cashflow report: convert every entry'`. The usage test.)
- met: Tests: existing tests asserting the old behaviour updated, and tests added for the four figures (The EUR→USD 404 assertion in exchange-rates.test.ts was changed to EUR→GBP. New tests were added in the recurring-rules, budgets, exchange-rates, finance and cli test files.)

Questions a reviewer would ask:

- Without `--currency`, should the opening balance be converted, or should the mixed-currency check also cover entries before the range? What did you intend?
- Is migration version 19 the next free version, and is the order in `moduleMigrations` consistent with how versions are applied?
- How should existing monthly rules that already drifted (for example next run 2024-04-29 after starting on the 31st) get their correct anchor?
- Should changing the cadence to monthly reset the anchor to the current next run day?
- Is `category` nullable on entries? The old SQL `category <> 'transfer'` excluded NULL categories from inflow and outflow, while the new JS comparison counts them.

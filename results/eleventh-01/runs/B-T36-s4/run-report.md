# Run B-T36-s4

Arm B (plain) · task T36 (bug-chain) · seed 4 · manifest db8ea492df448594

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
| Turns | 32 | record.json turns |
| Wall time (agent) | 7.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 60 / 25583 / 2216155 / 97860 | record.json tokens |
| Cost | $0.87 | record.json costUsd (harness transcript) |
| Diff | +312 −28 in 23 files | record.json diff |
| Scope | superset; extra files: src/modules/budgets/spend.ts, src/modules/exchange-rates/converter.ts, src/modules/exchange-rates/service.ts, src/modules/recurring-rules/migration.ts; forbidden touched: none; patch size ratio 1.63 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 31 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.87 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.70 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/budgets.test.ts; test/modules/recurring-rules.test.ts; test/report/cli.test.ts; test/report/finance.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Fix monthly rule day, convert budget and cash flow currencies, use inverse rates | record.json agentCommits |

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

Summary: The change meets all four points: a per-rule anchor day for monthly rules, per-entry conversion shared by the budget usage and report, bidirectional rate resolution, and currency-aware cashflow with a mixed-currency failure. Tests cover each figure; the remaining issues are minor, namely duplicated rounding logic, a lossy backfill for already-drifted rules, and per-day rate queries.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Two different conversion formulas for the same rate | `service.ts: `const convertedCents = Math.round((amountCents * rate.rateMicros) / 1_000_000);` versus converter.ts: `return convertMinor(amountCents, rateMicros)` | The convert endpoint and the budget and cashflow reports now round amounts through different code paths. If convertMinor rounds differently from Math.round (for example on negative half-cents), the same amount and rate can give different cents in different places. Reuse one function. |
| P2 | Backfill cannot recover the original start day of rules that already drifted | ``UPDATE recurring_rules SET anchor_day = CAST(substr(next_run_on, 9, 2) AS INTEGER);`` | A rule that began on the 31st but has already slid to the 29th in production gets anchor 29 and keeps the wrong day. This is probably unavoidable with no stored start date, but it is a data decision finance should know about, and nothing in the change says so. |
| P2 | One rate lookup per distinct (currency, day), with up to two queries each | ``const key = `${from}\|${asOf}`; ... rates.resolve(from, to, asOf);`` | The cache is keyed by day, so a long range of dated entries does up to 2 queries per day for every budget and for cashflow. The cashflow opening-balance query also loads every earlier entry into memory. This is fine at small volume and will degrade on large ledgers. |
| nit | Anchor update is a second, non-transactional statement | ``if (input.nextRunOn !== undefined) { execute(this.db, 'UPDATE recurring_rules SET anchor_day = ? WHERE id = ?', ...`` | It runs after the main UPDATE, so a failure between them would leave nextRunOn and anchor_day out of step. The anchor is also kept off the RecurringRule type and fetched with a separate query for every run step. |
| nit | Weak assertion for the missing-rate cashflow case | ``assert.throws(() => cashflow(ctx.db, {}, 'GBP'), /exchange rate EUR\/GBP missing for 2024-06-02\|exchange rate USD\/GBP missing for 2024-05-10/);`` | The regex accepts either of two messages, so the test does not pin which entry fails first. |

Acceptance points:

- met: 1. Monthly rule keeps its start day; falls on the last day of a short month and returns to its day afterwards (31st: Jan 31, Feb 29, Mar 31, Apr 30, May 31, Jun 30) (`first.setUTCDate(Math.min(anchorDay, lastDay));` in nextOccurrence, with the anchor stored per rule and read in `nextOccurrence(current.nextRunOn, current.cadence, this.deps.repos.recurringRules.anchorDay(current.id))`. Test: 'returns a monthly rule to its day after a short month' asserts the six expected dates.)
- met: 1. A rule starting on the 30th keeps the 30th; a rule starting on 2024-02-29 keeps the 29th (Test 'keeps the 30th and the 29th of February as the day of the month': ['2024-01-30','2024-02-29','2024-03-30'] and ['2024-02-29','2024-03-29','2024-04-29']. The anchor is set at create with `dayOfMonth(recurringRule.nextRunOn)`.)
- met: 1. Changing the next run date re-anchors the rule to the new date's day; daily and weekly unchanged (`if (input.nextRunOn !== undefined) { execute(this.db, 'UPDATE recurring_rules SET anchor_day = ? WHERE id = ?', [dayOfMonth(input.nextRunOn), id]); }`. Test 'keeps the day of a new next run date from then on' (02-15, 03-15, 04-15). The daily/weekly branch of nextOccurrence is untouched.)
- met: 2. Budget spend is converted into the budget currency at the latest rate on or before each entry's date, using either stored direction (`spentInCurrency` joins accounts for currency and applies `converterInto(db, currency)` per row with `row.occurred_at`; `resolve()` checks both directions. Test 'converts spend on other currencies at the rate of each entry day' expects 18000 + 16000 + 5000, using the inverse rate for the 06-12 entry.)
- met: 2. Usage endpoint and budgets report agree (Both call `spentInCurrency`: `this.db, categoryName, window, currency` via BudgetRepository.spent, and `const spentCents = spentInCurrency(db, b.category, window, b.currency);` in budgetVsActual.)
- met: 2. Missing rate gives 422 exchange_rate_missing with details {from,to,asOf} and message 'exchange rate <from>/<to> missing for <asOf>'; the report fails with the same message; code added to the catalogue and the document (`class ExchangeRateMissingError ... super('exchange_rate_missing', `exchange rate ${from}/${to} missing for ${asOf}`, { from, to, asOf })`; catalogue entry in errors.ts; row added to docs/ERROR_CODES.md. Route test asserts the full error body. Report test asserts `{ message: 'exchange rate USD/EUR missing for 2024-06-03' }`. The CLI test checks the `Report failed:` prefix for cashflow.)
- met: 2. A budget whose entries are all in its own currency does not change (`if (from === to) { return amountCents; }` in converterInto; existing budget test (USD budget, USD entries, spentCents 12000) was not edited.)
- met: 3. Convert uses the inverse: rateMicros = round(1e12 / stored), rateAsOf = stored day; most recent day wins across directions; the stored direction wins on the same day; no rate in either direction stays 404 (`Math.round(1_000_000_000_000 / inverse.rateMicros)`, `direct.asOf >= inverse.asOf` in resolve(). Tests: 'converts against the direction of a stored rate with its inverse' (rateMicros 1086957, rateAsOf 2024-06-01, 404 before the date), 'prefers the most recent day across both directions and the stored direction on a tie'. The old 404 assertion was moved to EUR/GBP.)
- met: 4. cashflow --currency converts every entry (opening balance and transfers included) at the rate of its own day; a missing rate fails as in point 2 (convertedCashflow: `before.reduce(... convert(Number(e.amount_cents), e.currency, e.occurred_at))` for the opening balance, per-entry `convert(...)` for in-range entries including the transfer branch. Test with `{ from: '2024-06' }, 'EUR'` expects closingCents 12400 (opening converted at the 05-10 rate). The CLI test asserts the missing-rate message.)
- met: 4. Without --currency: runs as today when all accounts with entries in range share a currency, otherwise fails with 'mixed currencies (EUR, USD): pass --currency ...' (assertSingleCurrency: `throw new Error(`mixed currencies (${rows.map((row) => row.currency).join(', ')}): pass --currency ...`)`, with the query ordered by currency and restricted to the range. CLI test matches `/^Report failed: mixed currencies \(EUR, USD\): pass --currency \.\.\.\n$/`.)
- met: 4. Document the flag in the usage text (`'  --currency <code>   Accounts report: only accounts in this currency. Cash flow report: convert every entry'` plus a test matching `/--currency <code>.*Cash flow report/`.)
- met: Existing tests pass; tests asserting the old behaviour are updated; tests added for the four figures (Hidden tests 17/17, regressions 0, typecheck true. Old EUR→USD 404 assertion changed to EUR→GBP. New tests added for rent dates, budget conversion in both the route and the report, inverse convert, and cashflow mixed/converted/missing rate.)

Questions a reviewer would ask:

- Is migration version 19 free? Does the runner order or reject duplicate versions across modules?
- Is the --currency value upper-cased or validated in args parsing? A lower-case `eur` would not equal 'EUR' and would report a missing rate rather than convert.
- Can convertMinor and the convert endpoint's Math.round give different cents for the same amount and rate, for example on negative amounts?
- How should rules that have already drifted in production be re-anchored, given that the migration backfills from the current next_run_on?
- For a transfer between a EUR and a USD account converted at different rates, is `transfersCents = trunc(volume / 2)` the intended figure? The two legs no longer cancel.

# Run B-T36-s3

Arm B (plain) · task T36 (bug-chain) · seed 3 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 439/439 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 27 | record.json turns |
| Wall time (agent) | 6.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 48 / 21526 / 1440707 / 79357 | record.json tokens |
| Cost | $0.68 | record.json costUsd (harness transcript) |
| Diff | +309 −50 in 22 files | record.json diff |
| Scope | superset; extra files: src/modules/exchange-rates/convert.ts, src/modules/exchange-rates/service.ts, src/modules/recurring-rules/anchor-migration.ts; forbidden touched: none; patch size ratio 1.73 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 26 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.68 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.50 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/budgets.test.ts; test/modules/recurring-rules.test.ts; test/report/cli.test.ts; test/report/finance.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Fix monthly rule day, budget and cash flow currency conversion, inverse rates | record.json agentCommits |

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

Summary: The change meets all four reported figures: anchor-day recurrence with a migration, per-entry rate resolution in both directions shared by the budget usage, budgets report, convert endpoint and cashflow, the new 422 code with its documentation, and mixed-currency handling in the cashflow report, with tests for each. The remaining issues are minor: the opening balance escapes the mixed-currency check, the backfill leaves already-clamped rules on the wrong day, and negative amounts round asymmetrically. The change also replaces SQL aggregation with unordered per-row loading.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Mixed-currency check ignores the opening-balance entries | ``const opening = range.from ? flowEntries(db, 'e.occurred_at < ?', [`${range.from}-01`]) : [];` ... `const currencies = [...new Set(entries.map((entry) => entry` | Only in-range entries are checked. With `--from` and no `--currency`, if the in-range entries are in one currency but earlier entries belong to an account in another, the opening balance is summed as raw cents of different currencies and the closing figures are silently wrong. That is the mixing bug the task describes. The spec wording ('accounts with entries in the range') permits it, but the figure is still wrong. |
| P2 | Backfill cannot recover the original day of rules that have already clamped | ``UPDATE recurring_rules SET anchor_day = CAST(substr(next_run_on, 9, 2) AS INTEGER);`` | A rule that started on the 31st and now has next_run_on 2024-07-29 (after running through the clamped months) gets anchor 29 and stays wrong after the migration. This may be unavoidable without stored history, but the limitation is undocumented and the migration has no test. |
| P2 | Rounding of negative converted amounts is asymmetric | ``return Math.round((cents * rateMicros) / 1_000_000);`` | The cashflow path now applies this to negative cents. Math.round rounds half toward +infinity, so +2.5 becomes 3 while -2.5 becomes -2, and an outflow and an inflow of the same size can convert to different magnitudes. Budget spend is positive so it is unaffected. |
| P2 | Aggregation moved from SQL to per-row loading, and the reported missing rate depends on row order | ``SELECT e.amount_cents, a.currency, e.occurred_at FROM entries e JOIN accounts a ON a.id = e.account_id WHERE e.category = ? AND e.amount_cents < 0 ...` (no ORD` | Same-currency budgets and single-currency cashflow previously used SUM/GROUP BY and now read every entry into memory. When several entries lack a rate, the `{from,to,asOf}` in the error is whichever row comes first in unspecified order. Grouping by (currency, day) or ordering the query would keep it cheap and deterministic. |
| nit | Category comparison semantics changed from SQL to JS | ``if (entry.category === 'transfer') total.transfers += Math.abs(amount);\n    else if (amount > 0) total.inflow += amount;`` | The old SQL used `category <> 'transfer'`, which excludes NULL categories from inflow and outflow. The JS version counts them. This only matters if entries.category is nullable. |

Acceptance points:

- met: 1. Monthly rule keeps its start day, clamps in short months and returns to the day afterwards (31st: 01-31, 02-29, 03-31, 04-30, 05-31, 06-30) (`first.setUTCDate(Math.min(anchorDay, lastDay));` with `nextOccurrence(current.nextRunOn, current.cadence, anchorDay)` in materialize; test 'keeps the start day of the month and returns to it after a short month' asserts the six dates.)
- met: 1. A rule starting on the 30th keeps the 30th; a rule starting on 2024-02-29 keeps the 29th (`monthlyDates('2024-01-30', '2024-03-31')` -> ['2024-01-30','2024-02-29','2024-03-30']; `monthlyDates('2024-02-29', '2024-04-30')` -> ['2024-02-29','2024-03-29','2024-04-29'].)
- met: 1. When the next run date is changed, the rule keeps the day of the new date (`const anchorDay = next.nextRunOn === existing.nextRunOn ? this.anchorDay(id) : dayOfMonth(next.nextRunOn);`; test 'keeps the day of a new next run date after it is changed' (PATCH to 2024-02-15 gives 04-15, 03-15, 02-15).)
- met: 1. Daily and weekly rules do not change (The daily/weekly branch of nextOccurrence is untouched; `anchorDay` defaults to `dayOfMonth(date)` so other callers behave as before.)
- met: 2. Every budget entry is converted into the budget currency at the latest rate on or before the entry's date, in either direction (`convertCents(this.deps.repos.exchangeRates, entry.spentCents, entry.currency, budget.currency, entry.occurredAt)` via `rates.resolve`; tests 'converts spend into the budget currency at the rate of each entry day' and 'uses a stored rate in the other direction for budget spend'.)
- met: 2. GET /budgets/:id/usage and the budgets report agree (Both use `convertCents` per entry with the same join on accounts and the same rounding (`entries.reduce((sum, e) => sum + convertCents(rates, Number(e.spent), e.currency, b.currency, e.occurred_at), 0)`).)
- met: 2. Missing rate: 422 exchange_rate_missing, details {from,to,asOf}, message 'exchange rate <from>/<to> missing for <asOf>'; the report fails with the same message (`super('exchange_rate_missing', `exchange rate ${from}/${to} missing for ${asOf}`, { from, to, asOf })`; usage test asserts the 422 body; finance test asserts the thrown message. The 'Report failed:' wrapper is exercised through the CLI only for cashflow, not for the budgets report.)
- met: 2. Add the code to the error catalogue and its document (`exchange_rate_missing: { status: 422, ... }` in src/shared/errors.ts and the new row in docs/ERROR_CODES.md.)
- met: 2. A budget whose entries are all in its own currency does not change (`if (from === to) { return cents; }` in convertCents; existing budget tests still pass (17/17, 0 regressions).)
- met: 3. Convert uses the inverse of a stored opposite-direction rate: 1e12/micros rounded, rateAsOf is the stored day; most recent day wins across directions; same day the stored direction wins; no rate either way stays 404 (`resolve`: `direct.asOf >= reverse.asOf` picks direct; `Math.round(1_000_000_000_000 / reverse.rateMicros)` with `rateAsOf: reverse.asOf`; tests 'converts against the stored direction by inverting the rate' and 'prefers the most recent day across directions and the stored direction on a tie'; the 404 test now uses EUR->GBP.)
- met: 4. cashflow --currency converts every entry (opening balance and transfers included) at the rate of its own day; a missing rate fails as in point 2 (`const convert = flowConverter(db, entries, currency)`; `let closing = opening.reduce((sum, entry) => sum + convert(entry), 0)`; test 'converts cash flow into the requested currency at the rate of each day' covers the opening balance via `{ from: '2024-06' }`; the CLI test covers the missing rate with `--currency GBP`. Transfers are converted in the same loop but have no test.)
- met: 4. Without --currency: runs as today when all accounts with entries in the range share one currency, otherwise fails with 'Report failed: mixed currencies (EUR, USD): pass --currency ...' (`throw new Error(`mixed currencies (${currencies.join(', ')}): pass --currency ...`)`; the CLI test matches `/^Report failed: mixed currencies \(EUR, USD\): pass --currency \.\.\./`.)
- met: 4. Document the flag in the usage text ('  --currency <code>   Accounts report: only this currency. Cashflow report: convert every entry into it at the rate of its day'; test 'documents --currency for cashflow in the usage text'.)
- met: Keep existing tests passing except where they assert the old behaviour; add tests for the four figures (The one changed assertion is the EUR->USD 404, now EUR->GBP; new tests exist in recurring-rules, budgets, exchange-rates, report/finance and report/cli.)

Questions a reviewer would ask:

- Is the hard-coded `version: 19` for the anchor migration the next free version, and does the migration runner order by version or by array position?
- How should rules that were already clamped before the migration get their original day? Is anchor = day of next_run_on accepted?
- Should the mixed-currency check also cover entries before `--from` that feed the opening balance?
- Is `--currency` normalised to upper case? A lowercase `eur` would not equal 'EUR' and would fail with a missing-rate error for EUR/eur.
- Is entries.category nullable? If so, was the change in how NULL categories are counted in inflow and outflow intended?
- Should an inflow and an outflow of equal size convert to equal magnitudes (round the magnitude, then apply the sign)?

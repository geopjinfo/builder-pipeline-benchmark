# Run E-plain-T36-s4

Arm E-plain (builder-pipeline-plain) · task T36 (bug-chain) · seed 4 · manifest 1ee39306c0a9dca0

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
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 27 | record.json turns |
| Wall time (agent) | 6.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 54 / 19341 / 1720581 / 81716 | record.json tokens |
| Cost | $0.69 | record.json costUsd (harness transcript) |
| Diff | +355 −47 in 18 files | record.json diff |
| Scope | superset; extra files: src/modules/exchange-rates/service.ts, src/modules/recurring-rules/anchor-migration.ts, src/shared/exchange.ts; forbidden touched: none; patch size ratio 1.93 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 26 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.69 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.56 | transcript, by parent_tool_use_id |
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

Summary: The change meets all four finance points with a shared rate lookup, an anchor-day column and a per-entry cashflow conversion, with tests added for each. The remaining concerns are the lossy migration backfill, an opening-entries reading of the mixed-currency rule, an anchor reset on an unchanged PATCH date, and per-entry query cost.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Migration backfill cannot recover the real anchor of rules that already drifted | `UPDATE recurring_rules SET anchor_day = CAST(substr(next_run_on, 9, 2) AS INTEGER);` | A rule started on the 31st that the old code had already moved to 2024-06-29 gets anchor 29, so finance's existing rent rule would keep running on the 29th. The original day is not in the table, but the earliest entry or the rule's created_at could be used as a hint. The migration comment and the change should say that the backfill is lossy and that affected rules need a PATCH of nextRunOn. No migration test covers this. |
| P2 | Mixed-currency check includes entries before the range | `if (!range.currency) {
    singleCurrency([...opening, ...inRange]);
  }` | The task says the report runs as today when every account 'with entries in the range' shares a currency. With --from, an account whose entries all predate the range and are in another currency makes the report fail. Counting it can be defended because the opening balance would be wrong otherwise, but it is a reading of the spec that the author should state. |
| P2 | Re-sending the unchanged nextRunOn resets the anchor | `input.nextRunOn === undefined ? this.anchorDay(id) : dayOfMonth(input.nextRunOn)` | A PATCH that carries the current clamped next run date (for example 2024-02-29 on an anchor-31 rule) turns the anchor into 29 although the date did not change. The spec says the anchor changes when the date is changed. Comparing with the existing value would avoid the reset. This is an edge case, and no test covers it. |
| P2 | Rate lookup runs per entry (N+1) and duplicates the repository's latest() | `return Math.round((amountCents * requireRate(db, from, to, asOf).rateMicros) / MICROS);` | Each non-matching-currency entry costs up to two queries, in budgets, in the report and in every cashflow month. It also adds a second implementation of 'latest rate' in src/shared/exchange.ts next to ExchangeRateRepository.latest. Memoising by (pair, day) in a single call and reusing the repository would remove the cost and the duplicate. |
| P2 | Missing-rate failure through the report command is not tested | `assert.throws(() => budgetVsActual(ctx.db, '2024-06-15'), { message: 'exchange rate USD/EUR missing for 2024-06-05' });` | The requirement is 'Report failed: ...' with exit 1. Only the query function is asserted for a missing rate. The CLI path is asserted only for the mixed-currency error. No test shows that usage and the budgets report return the same figure for one data set. |
| nit | `0 - total` instead of negation | `return 0 - total;` | It avoids -0, presumably for strict deepEqual, but it needs a comment. The same pattern is repeated in finance-queries.ts. |

Acceptance points:

- met: Monthly rule keeps the day of the month it started on, clamps in short months and returns to its day the month after (31st: 01-31, 02-29, 03-31, 04-30, 05-31, 06-30) (nextOccurrence: `first.setUTCDate(Math.min(anchorDay, lastDay));` with the anchor read from `recurringRules.anchorDay(current.id)` in the run loop. Test 'keeps the start day of a monthly rule across short months'.)
- met: A rule starting on the 30th keeps the 30th; a rule starting on 2024-02-29 keeps the 29th (insert stores `dayOfMonth(recurringRule.nextRunOn)`. Test 'keeps the 30th and the 29th of February starts' expects ['2024-01-30','2024-02-29','2024-03-30'] and ['2024-02-29','2024-03-29','2024-04-29'].)
- met: When the next run date is changed, the rule keeps the day of the new date from then on (update: `input.nextRunOn === undefined ? this.anchorDay(id) : dayOfMonth(input.nextRunOn)`. Test 'takes the day of a changed next run date as the new anchor'. Test 'keeps the anchor when another field changes'.)
- met: Daily and weekly rules do not change (The daily/weekly branch of nextOccurrence is untouched. Test 'leaves daily and weekly rules unchanged'.)
- met: Budget spend converted into the budget currency at the latest rate on or before each entry's date, either direction, inverse rounded to micros (BudgetRepository.spent: `convertCents(this.db, row.currency, currency, Number(row.amount_cents), row.occurred_at)`. findRate takes the inverse as `Math.round((MICROS * MICROS) / stored.rateMicros)`. Tests 'converts spend in another currency at the rate of the entry day' and 'uses the inverse of a rate stored in the other direction'.)
- met: Usage and the budgets report agree (Both go through shared convertCents. Report test 'converts budget spend into the budget currency' expects 18000, the same shape as the usage test. No test compares the two on one data set.)
- met: Missing rate: usage answers 422 exchange_rate_missing with details {from,to,asOf} and message 'exchange rate <from>/<to> missing for <asOf>'; the report fails with the same message (ExchangeRateMissingError(from, to, asOf) is thrown by requireRate. Budgets test asserts the 422 body. Finance test asserts `{ message: 'exchange rate USD/EUR missing for 2024-06-05' }`. The CLI 'Report failed:' / exit 1 path is only exercised for the mixed-currency case, not for a missing rate.)
- met: Code added to the error catalogue and its document (`exchange_rate_missing: { status: 422, ... }` in src/shared/errors.ts and a new row in docs/ERROR_CODES.md.)
- met: Single-currency budgets unchanged (convertCents returns the amount as is when `from === to`.)
- met: Convert endpoint uses the inverse of a stored rate (1e12 / micros, rounded), rateAsOf is the stored day (Service now calls `findRate(this.deps.db, from, to, asOf)`. Test expects `rateMicros: 1086957` and `rateAsOf: '2024-06-01'` for a stored 920000.)
- met: Most recent day wins across directions; on the same day the stored direction wins; no rate in either direction stays 404 (`return inverse.rateAsOf > direct.rateAsOf ? inverse : direct;` favours direct on ties. Test 'prefers the most recent day across directions...' covers newer, older, same day, and the reverse request. The 404 test uses EUR/GBP and a date before any rate.)
- met: Cashflow with --currency converts every entry, including opening balance and transfers, at the rate of its own day; a missing rate fails as in point 2 (`amountOf` is applied to the opening entries, to transfer legs and to the other entries. Test expects 'exchange rate EUR/USD missing for 2024-05-20'.)
- met: Cashflow without --currency runs as today when every account with entries in the range shares a currency, else fails with 'mixed currencies (EUR, USD): pass --currency ...' (singleCurrency throws the exact message. The CLI test asserts 'Report failed: mixed currencies (EUR, USD): pass --currency ...\n'. One deviation: the check also covers pre-range (opening) entries, see the findings.)
- met: Flag documented in the usage text (`'  --currency <code>   Accounts: only this currency. Cashflow: convert every entry into it at the rate of its day'`, with a test on usage().)
- met: Existing tests that asserted the old behaviour updated; tests added for the four figures (The exchange-rates 404 test now uses EUR/GBP and a pre-rate date. New tests were added in the recurring-rules, budgets, exchange-rates and finance suites.)

Questions a reviewer would ask:

- What should happen to existing monthly rules whose next_run_on was already moved by the old clamping? The backfill takes the clamped day.
- Should a rule that has entries only before --from, in another currency, make cashflow without --currency fail?
- Is a PATCH carrying the same nextRunOn meant to reset the anchor?
- Is lower-case --currency usd normalised anywhere? An unnormalised value would show up as a missing rate.

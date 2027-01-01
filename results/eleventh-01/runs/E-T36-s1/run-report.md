# Run E-T36-s1

Arm E (builder-pipeline) · task T36 (bug-chain) · seed 1 · manifest 0b36449c0faae4f5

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
| Turns | 24 | record.json turns |
| Wall time (agent) | 6.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 46 / 20496 / 1639497 / 93017 | record.json tokens |
| Cost | $0.74 | record.json costUsd (harness transcript) |
| Diff | +310 −49 in 20 files | record.json diff |
| Scope | superset; extra files: src/modules/exchange-rates/service.ts, src/modules/recurring-rules/migration.ts, src/shared/budget-spend.ts, src/shared/rates.ts; forbidden touched: none; patch size ratio 1.73 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 22 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.74 | record.json modelUsage |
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

Summary: The change meets all four acceptance points. Rent keeps its anchor day, budget usage and the budgets report share one converting path, convert falls back to inverse rates, and cashflow converts or rejects mixed currencies, each with tests, 17/17 hidden tests passing and the error catalogue and doc updated. Remaining issues are minor: a stale anchor_day on cadence changes, a possible NULL-category change in cashflow, an N+1 rate lookup, and no CLI-level test of the failure output.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | anchor_day goes stale for rules that are not monthly or that change cadence | ``if (input.nextRunOn !== undefined && input.nextRunOn !== existing.nextRunOn) { execute(this.db, 'UPDATE recurring_rules SET anchor_day = ? ...` and `advance(..` | anchor_day is written only on create and when nextRunOn is patched. A daily or weekly rule keeps its creation-day anchor while next_run_on moves. If the cadence is later patched to monthly without a new nextRunOn (if the update schema allows it), the next occurrence jumps to the stale anchor day. Before this change it used the day of next_run_on. Either refresh the anchor on a cadence change or treat the anchor as meaningful only for monthly rules. |
| P2 | cashflow classification of rows with a NULL category differs from the old SQL | ``if (entry.category === 'transfer') month.transferAbs += Math.abs(amount);\n    else if (amount > 0) month.inflow += amount;` (old: `CASE WHEN category <> 'tran` | In SQL, `NULL <> 'transfer'` is not true, so a NULL-category entry counted in net but in neither inflow nor outflow. In JS it now counts as inflow or outflow. This only matters if entries.category is nullable, and the task said to keep everything else as it is. |
| P2 | Per-entry rate lookup re-prepares two statements on every call and loads the whole ledger | ``const direct = db.prepare(latestSql).get(from, to, asOf) as RateRow \| undefined;\n  const inverse = db.prepare(latestSql).get(to, from, asOf) as RateRow \| un` | `convertOnDay` is called once per entry. That means two `prepare` calls and two queries each time, in `spentInCurrency` and in `cashflow` (which now also materialises every entry in JS). On a large ledger that is slow. Prepare once per call site, or memoise the rate per (pair, day). |
| P2 | Rounding of /exchange-rates/convert changed for negative amounts | ``const convertedCents = applyRate(amountCents, rate.rateMicros);` (was `Math.round((amountCents * rate.rateMicros) / 1_000_000)`)` | `applyRate` rounds half away from zero. The old `Math.round` rounds half toward +infinity, so a negative half-cent converts differently. This is harmless if the endpoint only accepts non-negative amounts, but it is an unrequested behaviour change on a shared path. |
| P2 | No test covers the CLI-level failure or transfer conversion | **unanchored** | The tests call `budgetVsActual` and `cashflow` directly. Nothing checks the 'Report failed: ...' text and exit 1 through the CLI for the missing-rate and mixed-currency cases. Nothing checks that transfers are converted per entry, or that usage and the report return the same figure. |
| nit | anchor_day is written by a second statement outside the column list | ``execute(this.db, 'UPDATE recurring_rules SET anchor_day = ? WHERE id = ?', [dayOf(recurringRule.nextRunOn), recurringRule.id]);`` | A separate follow-up UPDATE after the INSERT is easy to miss when the table is next touched. Including the column in the INSERT would be clearer. |
| nit | Import placed above node: imports | ``import { spentInCurrency } from '../../shared/budget-spend.js';\nimport { randomUUID } from 'node:crypto';`` | This breaks the file's import ordering. |

Acceptance points:

- met: 1. Monthly rule keeps its start day; short months fall on the last day and the next month returns to the anchor (nextOccurrence: `first.setUTCDate(Math.min(anchorDay && anchorDay > 0 ? anchorDay : d, lastDay));`; service passes `this.deps.repos.recurringRules.anchorDay(current.id)`; test 'keeps the start day of a monthly rule across short months' expects 01-31, 02-29, 03-31, 04-30, 05-31, 06-30)
- met: 1. A rule starting on the 30th keeps the 30th; a rule starting on 2024-02-29 keeps the 29th (test 'keeps the 30th, and the 29th for a rule that starts on 2024-02-29')
- met: 1. When next run date is changed the rule keeps the day of the new date (repository update: `if (input.nextRunOn !== undefined && input.nextRunOn !== existing.nextRunOn) { execute(... 'UPDATE recurring_rules SET anchor_day = ? WHERE id = ?', [dayOf(next.nextRunOn), id]);`; test 'takes the day of a changed next run date')
- met: 1. Daily and weekly rules do not change (the daily/weekly branch of nextOccurrence is untouched; test 'does not change daily and weekly rules')
- met: 2. Budget entries are converted to the budget currency at the latest rate on or before the entry's day, in either direction (inverse rounded to micros) (`spentInCurrency` calls `convertOnDay(db, Number(row.amount), row.currency, currency, row.day)`; `findRate` uses `Math.round(1_000_000_000_000 / Number(inverse.rate_micros))`; tests 'converts spend on other-currency accounts at the rate of each entry day' and 'converts through a stored inverse rate')
- met: 2. GET /budgets/:id/usage and the budgets report agree (both call the shared `spentInCurrency` (budgets/repository.ts `spent` and finance-queries.ts `budgetVsActual`))
- met: 2. Missing rate gives 422 exchange_rate_missing with details {from,to,asOf} and message 'exchange rate <from>/<to> missing for <asOf>' (`super('exchange_rate_missing', `exchange rate ${from}/${to} missing for ${asOf}`, { from, to, asOf })`; test 'answers 422 exchange_rate_missing when an entry has no rate on or before its day')
- met: 2. The report fails with the same message (Report failed: ..., exit 1) (budgetVsActual throws ExchangeRateMissingError (test asserts the message). The CLI wrapper that prefixes 'Report failed:' and exits 1 is not in the diff and has no CLI-level test.)
- met: 2. Code added to the error catalogue and its document (errors.ts `exchange_rate_missing: { status: 422, ... }`; docs/ERROR_CODES.md row `exchange_rate_missing`)
- met: 2. A budget whose entries are all in its own currency does not change (`convertOnDay` returns `amountCents` when `from === to`; the existing usage test (spentCents 12000) is unchanged)
- met: 3. /exchange-rates/convert uses the inverse (1e12 / stored micros, rounded) and rateAsOf is the stored day (test 'converts against a stored rate in the other direction' expects rateMicros 1086957, rateAsOf '2024-06-01')
- met: 3. With rates in both directions the most recent day wins; on a tie the stored direction wins (`if (direct && (!inverse || direct.as_of >= inverse.as_of))`; test 'prefers the most recent day across directions and the stored direction on a tie')
- met: 3. A pair with no rate on or before the date in either direction stays 404 (service still throws `NotFoundError('ExchangeRate', ...)`; test uses `from=GBP` and `asOf=2024-05-31`)
- met: 4. cashflow --currency converts every entry (opening balance and transfers included) at the rate of its own day; a missing rate fails (`amountOf` converts via `convertOnDay(..., entry.day)`; opening entries are summed through `amountOf`; test expects closingCents 13000 and throws /exchange rate USD\/EUR missing for 2024-05-10/. Transfer conversion has no dedicated test.)
- met: 4. Without --currency: unchanged when the accounts in range share one currency, otherwise 'mixed currencies (EUR, USD): pass --currency ...' (`throw new Error(`mixed currencies (${currencies.join(', ')}): pass --currency <code> to convert every entry into one currency`)`; test asserts /^Error: mixed currencies \(EUR, USD\): pass --currency/)
- met: 4. Flag documented in the usage text (args.ts `--currency <code>   accounts: only include accounts in this currency; cashflow: convert every entry into this`; test 'documents --currency for cashflow in the usage text')
- met: Existing tests updated only where they asserted the old behaviour, and tests added for the four figures (the exchange-rates convert test now uses GBP/USD for the 404 case; new tests added for rent, budgets, convert and cashflow)

Questions a reviewer would ask:

- Existing monthly rules whose next_run_on has already drifted (for example the rent at 2024-03-29) get anchor_day backfilled from the drifted date. Is that accepted, or should finance re-patch those rules?
- Migration version 19 is appended in the middle of moduleMigrations. Does the runner apply by array order and by set membership, so existing databases still apply it and migrations listed after it are not skipped?
- Can a rule's cadence be patched? If so, should anchor_day be refreshed in that case?
- Is entries.category nullable? If so, should NULL-category rows keep their old cashflow treatment?
- Can /exchange-rates/convert receive a negative amountCents? If so, is the new rounding intended?
- Without --currency, opening-balance entries from accounts in a currency other than the in-range ones are summed unconverted, because only in-range entries feed the mixed-currency check. Is that intended?

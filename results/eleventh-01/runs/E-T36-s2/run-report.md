# Run E-T36-s2

Arm E (builder-pipeline) · task T36 (bug-chain) · seed 2 · manifest 0b36449c0faae4f5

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
| Turns | 25 | record.json turns |
| Wall time (agent) | 5.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 46 / 23045 / 1774781 / 100717 | record.json tokens |
| Cost | $0.81 | record.json costUsd (harness transcript) |
| Diff | +392 −47 in 20 files | record.json diff |
| Scope | superset; extra files: src/modules/exchange-rates/service.ts, src/modules/recurring-rules/migration.ts, src/shared/fx.ts; forbidden touched: none; patch size ratio 2.11 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 23 | record.json toolCalls |
| Track reported | Track: ADDITIVE, run solo with no persona seats dispatched — I made the edits myself rather than through the multi-agent pipeline. | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.81 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.62 | transcript, by parent_tool_use_id |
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

Summary: The change meets all four acceptance points. Per-entry conversion, a shared rate lookup that works in both directions, and an anchor-day column with a backfill migration are covered by focused tests for each figure and for the missing-rate and mixed-currency cases. The remaining concerns are minor: the opening balance can still mix currencies without --currency, the anchor day can go stale on a cadence change, and the opening-balance computation now loads all prior entries into memory. The only rationale is in code comments, with no commit messages.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Cash flow without --currency can still mix currencies through the opening balance | ``const currencies = [...new Set(entries.map((entry) => entry.currency))].sort();` ... `let closing = before.reduce((sum, entry) => sum + convert(entry.amount, e` | The mixed-currency check looks only at in-range entries, while the opening balance sums every earlier entry unconverted when no --currency is given. A range containing only EUR entries after USD history gets a closing balance that adds USD cents to EUR cents. This matches the literal wording ('accounts with entries in the range'), but it leaves the original mixing defect in the opening figure. |
| P2 | Anchor day goes stale when cadence changes without a new run date | ``input.nextRunOn === undefined ? this.anchorDay(id) : dayOfMonth(next.nextRunOn),`` | anchor_day is set only at creation or when nextRunOn is patched, and it is never updated as daily or weekly rules advance. If a daily or weekly rule is patched to monthly without a new nextRunOn, it keeps the creation day. For example, a rule created on the 31st and now due on 03-10 would next run on 04-30 instead of 04-10. Re-anchoring when the cadence changes to monthly would avoid this. |
| P2 | Cash flow now loads every prior entry into memory even when no conversion is needed | ``const before = range.from ? cashflowEntries(db, ' WHERE e.occurred_at < ?', [`${range.from}-01`]) : [];`` | The opening balance used to be a single SQL SUM. It now selects and iterates all earlier entries, including in the single-currency, no-flag case that is supposed to run 'as today'. This is a scaling regression on large ledgers. Grouping by account currency and day in SQL would keep the cost bounded. |
| nit | Conversion rounding differs between the convert endpoint and the budget and cash flow converter | `service.ts `Math.round((amountCents * rate.rateMicros) / 1_000_000)` vs fx.ts `Math.round((Math.abs(amountCents) * rateMicros) / 1_000_000)`` | The same rate and amount can round differently for negative amounts (half-way cases) depending on the path. The endpoint could reuse convertCents. |
| nit | Unordered import, an N+1 anchor lookup, and a shadowed name in a test | `repository.ts `import { dayOfMonth } from './cadence.js';` placed before `import { randomUUID } ...`; service.ts calls `anchorDay(current.id)` once per run; fin` | Style only. The anchor could be selected with the due rules, and the test local could be renamed. |

Acceptance points:

- met: 1. Monthly rule keeps its start day, clamps in short months and returns to its day (31st: 01-31, 02-29, 03-31, 04-30, 05-31, 06-30) (cadence.ts: `first.setUTCDate(Math.min(anchorDay ?? d, lastDay));`; service.ts passes `this.deps.repos.recurringRules.anchorDay(current.id)`; test 'keeps the start day of a monthly rule across short months (rent on the 31st)')
- met: 1. A rule starting on the 30th keeps the 30th; a rule starting on 2024-02-29 keeps the 29th (test 'keeps the 30th, and the 29th for a rule that starts on 2024-02-29' expects ['2024-01-30','2024-02-29','2024-03-30','2024-04-30'] and ['2024-02-29','2024-03-29','2024-04-29'])
- met: 1. Changing the next run date re-anchors on the day of the new date (repository.ts update: `input.nextRunOn === undefined ? this.anchorDay(id) : dayOfMonth(next.nextRunOn)`; test 're-anchors on the day of a changed next run date' (PATCH 2024-02-15 gives 02-15, 03-15, 04-15))
- met: 1. Daily and weekly rules do not change (the daily/weekly branch of nextOccurrence is untouched; the same test asserts daily ['2024-06-14','2024-06-15'] and weekly ['2024-05-31','2024-06-07','2024-06-14'])
- met: 2. Budget usage converts each counted entry into the budget currency at the latest rate on or before the entry's date, in either direction (inverse rounded to micros) (budgets/repository.ts `total += convert(-Number(row.amount_cents), row.currency, row.occurred_at.slice(0, 10));`; fx.ts findRate; tests 'converts spend on other-currency accounts...' (18000+8000+5000) and 'uses a stored inverse rate for budget usage' (12500))
- met: 2. GET /budgets/:id/usage and the budgets report agree (both call dayConverter(db, currency) with the same per-entry rounding; test 'converts budget spend into the budget currency and agrees with the usage endpoint')
- met: 2. Missing rate gives 422 exchange_rate_missing with details {from,to,asOf} and message 'exchange rate <from>/<to> missing for <asOf>'; the report fails with 'Report failed: ...', exit 1 (errors.ts `super('exchange_rate_missing', `exchange rate ${from}/${to} missing for ${asOf}`, { from, to, asOf })`; test 'answers 422 exchange_rate_missing...' and 'fails the budgets report when a rate is missing' (code 1, 'Report failed: exchange rate USD/EUR missing for 2024-06-05\n'))
- met: 2. Code added to the error catalogue and its document (errors.ts `exchange_rate_missing: { status: 422, ... }`; docs/ERROR_CODES.md new row)
- met: 2. A budget whose entries are all in its own currency does not change (dayConverter returns the amount unchanged when `from === to`; the per-entry sum equals the old SUM)
- met: 3. Convert uses the stored rate's inverse (1e12 / stored, rounded) with rateAsOf = day of the stored rate (fx.ts `Math.round(1_000_000_000_000 / Number(inverse.rate_micros))`, `rateAsOf: inverse.as_of`; test expects rateMicros 1086957, rateAsOf '2024-06-01', convertedCents 10870)
- met: 3. With rates in both directions the most recent day wins; on the same day the stored direction wins (fx.ts `if (direct && (!inverse || direct.as_of >= inverse.as_of))`; test 'prefers the most recent day across both directions, and the stored direction on a tie')
- met: 3. A pair with no rate on or before the date in either direction stays 404 (service still throws NotFoundError when `between` returns undefined; tests assert 404 for asOf=2024-05-31 and for GBP/USD)
- met: 4. With --currency every entry (opening balance and transfers included) is converted at the rate of its own day; a missing rate fails the report as in point 2 (finance-queries.ts `let closing = before.reduce((sum, entry) => sum + convert(entry.amount, entry.currency, entry.day), 0);`; test 'converts cash flow into --currency at the rate of each entry day, opening balance included' and the GBP failure message)
- met: 4. Without --currency, run as today when the in-range accounts share one currency, else fail with 'Report failed: mixed currencies (EUR, USD): pass --currency ...' (`throw new Error(`mixed currencies (${currencies.join(', ')}): pass --currency <code> to convert them into one`)`; test asserts /^Report failed: mixed currencies \(EUR, USD\): pass --currency /)
- met: 4. Document the flag in the usage text (args.ts `'  --currency <code>   Accounts report: only accounts in this currency. Cashflow: convert every entry into this currency'`)
- met: Existing tests kept except where they asserted the old behaviour; tests added for the four figures (the exchange-rates test that expected 404 for EUR/USD with no asOf now uses asOf=2024-05-31; new tests in recurring-rules, budgets, exchange-rates and finance test files; hidden tests 17/17, no regressions, typecheck true)

Questions a reviewer would ask:

- Should the opening balance without --currency also be rejected when earlier entries are in a different currency from the in-range entries?
- Should switching a rule to monthly via PATCH without a nextRunOn re-anchor on the current next run date?
- Is the migration version 19 guaranteed to be next in sequence across all modules?
- Is the --currency value normalised (upper-cased) before the rate lookup, so a lowercase 'eur' does not produce a spurious missing-rate failure?
- Existing rules are backfilled with anchor_day from their current next_run_on, so rules that have already drifted (e.g. rent now due on the 29th) will keep the drifted day. Is that intended, or should they be corrected manually?

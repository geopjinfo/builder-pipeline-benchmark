# Run E-T36-s5

Arm E (builder-pipeline) · task T36 (bug-chain) · seed 5 · manifest 0b36449c0faae4f5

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
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 31 | record.json turns |
| Wall time (agent) | 5.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 56 / 23512 / 2329050 / 106274 | record.json tokens |
| Cost | $0.89 | record.json costUsd (harness transcript) |
| Diff | +414 −48 in 19 files | record.json diff |
| Scope | superset; extra files: README.md, src/modules/exchange-rates/service.ts, src/modules/recurring-rules/migration.ts, src/shared/exchange.ts; forbidden touched: none; patch size ratio 2.22 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 5; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 29 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.89 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.74 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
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

Summary: The change meets all four acceptance points. It shares rate and anchor logic between the API and the report CLI, adds the error code with its documentation, and has tests for each figure. Remaining issues are minor: the opening-balance currency gap, asymmetric rounding of negative amounts, and re-anchoring broader than the task asked.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Mixed-currency guard ignores the entries that make up the opening balance | `const currencies = [...new Set(entries.map((entry) => entry.currency))].sort();  ...  let closing = opening.reduce((sum, entry) => sum + toTarget(entry), 0);` | Without --currency, entries before `--from` are summed into the opening balance without a currency check. If the range holds only USD entries and earlier entries are EUR, the closing figures silently add EUR cents to USD. This matches a literal reading of 'accounts with entries in the range', but it is the same class of defect finance reported. |
| P2 | Signed rounding is asymmetric for negative amounts in cash flow | `return Math.round((amountCents * rateMicros) / MICROS);  ...  convert(cents, entry.currency, currency, ...)` | Cash flow converts signed cents. `Math.round` rounds half toward +infinity, so +5 at rate 0.5 gives 3 while -5 gives -2. The two sides of a transfer, or an inflow and outflow of equal size, can then differ by a cent. Budget spend is converted as a positive amount, so it is not affected. |
| P2 | Re-anchoring also fires on cadence change and when nextRunOn is merely resent | `const reanchor = input.nextRunOn !== undefined \|\| next.cadence !== existing.cadence;` | The task only asks for re-anchoring when the next run date is changed. A PATCH that resends the current, already-clamped date (e.g. 2024-02-29 for a 31st rule) silently drops the 31st anchor. The cadence-change trigger is also unrequested and untested. |
| P2 | Migration backfill cannot recover the true anchor of rules already clamped | `UPDATE recurring_rules SET anchor_day = CAST(substr(next_run_on, 9, 2) AS INTEGER);` | A monthly rule whose next date is currently 2024-02-29 after starting on the 31st is backfilled with 29. This is unavoidable with the available data, but the change does not say so, and the backfill is untested. |
| nit | Rate resolution is implemented twice | `resolve(from: string, to: string, asOf: string): RateQuote \| undefined {  ...  export function createRateResolver(db: DatabaseSync)` | The repository method and the report resolver issue the same two queries. The shared `pickRate` keeps the policy consistent, but the SQL is duplicated. |

Acceptance points:

- met: 1. Monthly rule keeps its start day, clamps in short months and returns to the day afterwards (31st: 01-31, 02-29, 03-31, 04-30, 05-31, 06-30) (cadence.ts `first.setUTCDate(Math.min(anchorDay, lastDay));`; service.ts `nextOccurrence(current.nextRunOn, current.cadence, anchorDay)` with `anchorDay` read once before the loop; test 'keeps the day it started on across short months')
- met: 1. A rule starting on the 30th keeps the 30th; a rule starting on 2024-02-29 keeps the 29th (create stores `dayOfMonth(recurringRule.nextRunOn)`; test `nextOccurrence('2024-02-29', 'monthly', 30) === '2024-03-30'` and `nextOccurrence('2024-03-29', 'monthly', 29) === '2024-04-29'`. Only the helper is tested for these, not an end-to-end rule.)
- met: 1. Changing the next run date re-anchors the rule on the new date's day (repository.ts `const reanchor = input.nextRunOn !== undefined || next.cadence !== existing.cadence;` and `anchor_day = ?`; test 'takes the day of a changed next run date from then on')
- met: 1. Daily and weekly rules unchanged (daily/weekly branch of nextOccurrence untouched; test `nextOccurrence('2024-01-31', 'daily') === '2024-02-01'` and weekly `'2024-02-07'`)
- met: 2. Budget entries converted into the budget currency at the latest rate on or before the entry's day, in either direction, rounded to micros when inverted (service.ts `this.deps.repos.exchangeRates.resolve(entry.currency, budget.currency, day)` and `convertCents(entry.spentCents, rate.rateMicros)`; exchange.ts `invertMicros`; tests 'converts a USD entry at the latest rate...' and 'uses a rate stored in the other direction...')
- met: 2. Usage endpoint and budgets report agree (report `budgetVsActual` uses the same per-entry `convert(-Number(entry.amount_cents), entry.currency, b.currency, entry.occurred_at.slice(0, 10))` and the shared `pickRate`/`convertCents`; the first budgets test asserts 23000 from both)
- met: 2. Missing rate gives 422 exchange_rate_missing with {from,to,asOf} and the message 'exchange rate <from>/<to> missing for <asOf>'; the report fails with 'Report failed: ...' and exit 1 (errors.ts `ExchangeRateMissingError` -> `exchange rate ${from}/${to} missing for ${asOf}`, with `{ from, to, asOf }` details; tests 'answers 422 exchange_rate_missing...' and 'fails the budgets report with Report failed and exit 1')
- met: 2. Code added to the error catalogue and its document (errors.ts `exchange_rate_missing: { status: 422, ... }`; docs/ERROR_CODES.md new row)
- met: 2. A budget whose entries are all in its own currency does not change (service.ts `if (entry.currency === budget.currency) { spentCents += entry.spentCents; continue; }`; test 'needs no rate when every entry is in the budget currency')
- met: 3. Convert falls back to the inverse (1e12 / stored micros, rounded); rateAsOf is the stored rate's day (exchange.ts `Math.round((MICROS * MICROS) / rateMicros)` and `{ asOf: opposite.asOf, rateMicros: invertMicros(...) }`; test expects rateMicros 1086957, rateAsOf '2024-06-01')
- met: 3. Most recent day wins; on the same day the stored direction wins; no rate in either direction stays 404 (pickRate `direct.asOf >= opposite.asOf`; tests 'prefers the most recent day, then the stored direction' and 'stays 404 without a rate...')
- met: 4. With --currency every entry, including the opening balance and transfers, is converted at the rate of its own day; a missing rate fails the report as in point 2 (finance-queries.ts `let closing = opening.reduce((sum, entry) => sum + toTarget(entry), 0);` and the transfer bucket built from the converted `amount`; tests 'converts every entry at the rate of its own day with --currency' and 'fails with a missing rate under --currency')
- met: 4. Without --currency, run as today when all accounts with entries in the range share one currency, else fail with 'Report failed: mixed currencies (EUR, USD): pass --currency ...' (`throw new Error(`mixed currencies (${currencies.join(', ')}): pass --currency ...`)`; tests 'fails without --currency...' and 'runs when the accounts in the range share a currency')
- met: 4. Flag documented in the usage text (args.ts `'  --currency <code>   accounts: only accounts in this currency; cashflow: convert every entry into this'`; test 'documents the flag for cash flow in the usage text')
- met: Existing tests kept, tests asserting the old behaviour updated, tests added for the four figures (exchange-rates.test.ts missing-rate case changed from `to=USD` to `to=GBP`; new test/modules/finance-figures.test.ts covers all four points)

Questions a reviewer would ask:

- Should the mixed-currency check also cover accounts whose entries only feed the opening balance?
- Is the migration version 19 in the middle of `moduleMigrations` safe with the migration runner's ordering and the other modules' version numbers?
- Was re-anchoring on a cadence change intended, or only on a changed nextRunOn?
- Is the half-cent rounding of negative converted amounts acceptable to finance for cash flow?
- Are there other writers of recurring_rules (imports, seeds) that skip anchor_day? The null fallback to the next_run_on day suggests so.

# Run E-T36-s4

Arm E (builder-pipeline) · task T36 (bug-chain) · seed 4 · manifest 0b36449c0faae4f5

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
| Turns | 14 | record.json turns |
| Wall time (agent) | 6.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 24 / 9211 / 675982 / 80191 | record.json tokens |
| Cost | $1.03 | record.json costUsd (harness transcript) |
| Diff | +389 −47 in 20 files | record.json diff |
| Scope | superset; extra files: README.md, src/core/exchange.ts, src/modules/exchange-rates/service.ts, src/modules/recurring-rules/migration.ts; forbidden touched: none; patch size ratio 2.1 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 39 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.03 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.34 · module-builder 0.44 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/finance-figures.md | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/recurring-rules.test.ts; test/report/cli.test.ts; test/report/finance.test.ts | grader.json visibleTestsExtended |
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

Summary: The change meets all four points: a shared rate resolver with inverse fallback serves the convert endpoint, budget usage, the budgets report and cashflow, and monthly rules keep a stored anchor day. Tests cover each figure; the remaining concerns are a stale anchor after a cadence change, asymmetric rounding of negative amounts, and an unchecked opening-balance currency.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Anchor day goes stale when the cadence is changed without changing nextRunOn | ``input.nextRunOn === undefined ? this.anchorDay(id) : dayOf(next.nextRunOn),`` | Daily and weekly advances never update anchor_day, so it stays at the creation day. If such a rule is PATCHed to monthly without a new nextRunOn, the monthly rule runs on the old creation day, not the day of its current next run date. The previous behaviour used the day of nextRunOn. The task says the day follows the next run date, so a cadence change should re-anchor, or advance should keep the anchor in step for non-monthly cadences. |
| P2 | Rounding of negative converted amounts is asymmetric | ``return Math.round((amountCents * rateMicros) / 1_000_000);` applied to negative entries in convertedSpend and cashflow` | Math.round rounds exact halves toward +Infinity, so -2.5 becomes -2 but 2.5 becomes 3. Spend (negative entries) therefore rounds half-cents down in magnitude, which differs from /exchange-rates/convert for the same positive amount. Sign-symmetric rounding of the magnitude would be consistent. |
| P2 | Opening balance in an unconverted cashflow can silently mix currencies | ``const before = db.prepare('SELECT e.category, e.amount_cents, e.occurred_at, a.currency FROM entries e JOIN accounts a ON a.id = e.account_id WHERE e.occurred_` | The mixed-currency check covers only entries inside the range. With --from and no --currency, entries before the range in another currency are summed into the opening and closing balances unconverted. This matches the literal task wording (accounts with entries in the range) but reproduces the original bug for the closing figure. |
| nit | Cashflow now aggregates in JS over all entries | ``.prepare(`SELECT e.category, e.amount_cents, e.occurred_at, a.currency FROM entries e JOIN accounts a ON a.id = e.account_id${where}`)`` | The SQL aggregation is replaced by loading every row. That is needed for per-day conversion, but a same-currency fast path would keep the old cost for the common case. |
| nit | Import placed above the existing imports; odd fallback value | ``import { nextOccurrence } from '../../src/modules/recurring-rules/cadence.js';` and `dayOf(row?.next_run_on ?? '0000-00-01')`` | Style only: the import is out of order, and the fallback date for a missing row is an arbitrary sentinel. |

Acceptance points:

- met: 1. Monthly rule keeps its start day (31st -> 29 Feb -> 31 Mar -> 30 Apr ...) (`first.setUTCDate(Math.min(anchorDay ?? d, lastDay));`; materialize passes `nextOccurrence(current.nextRunOn, current.cadence, anchorDay)`; test 'keeps the start day of the month and returns to it after a short month' asserts 01-31, 02-29, 03-31, 04-30, 05-31, 06-30)
- met: 1. A rule starting on the 30th keeps the 30th; a rule starting 2024-02-29 keeps the 29th (test 'keeps a start on the 30th and a start on 29 February')
- met: 1. Changing the next run date re-anchors on the new date's day; daily and weekly unchanged (`input.nextRunOn === undefined ? this.anchorDay(id) : dayOf(next.nextRunOn)`; tests 're-anchors on the day of a changed nextRunOn...' and 'leaves daily and weekly cadences unchanged')
- met: 2. Budget usage and budgets report convert each entry at the latest rate on or before its own date, in either direction (`total += convertAt(resolve, Number(row.amount_cents), row.currency, currency, row.occurred_at.slice(0, 10));` shared by BudgetRepository.spent and budgetVsActual; tests 'converts each entry into the budget currency...' and 'serves a budget conversion from a stored inverse rate')
- met: 2. Missing rate gives 422 exchange_rate_missing with {from,to,asOf}, the message 'exchange rate <from>/<to> missing for <asOf>', and report failure 'Report failed: ...' with exit 1; code added to the catalogue and its document (`exchange_rate_missing: { status: 422, ...}`, ExchangeRateMissingError, ERROR_CODES.md row; test 'fails with exchange_rate_missing (422) in usage and with a report failure...')
- met: 2. Budgets whose entries are all in their own currency are unchanged (`if (from === to) { return amountCents; }` in convertAt; existing budget tests still pass)
- met: 3. Convert endpoint falls back to the inverse (1e12 / micros, rounded) with the stored rate's day; most recent day wins, stored direction wins on a tie; no rate in either direction stays 404 (`Math.round(1_000_000_000_000 / Number(reverse.rate_micros))`, `direct.as_of >= reverse.as_of`; tests 'converts in the reverse direction...', 'prefers the most recent day across directions and the stored direction on a tie', and the 404 assertions for the GBP pair and for asOf=2024-05-31)
- met: 4. cashflow --currency converts every entry (opening balance and transfers included) at its own day's rate; a missing rate fails as in point 2 (`convert` is applied to the opening loop and to every entry; tests 'converts every cash flow entry, the opening balance and transfers included...' and 'fails a cash flow conversion when no rate serves an entry day')
- met: 4. Without --currency, run as today if the currencies match, else fail with 'mixed currencies (EUR, USD): pass --currency ...' (`throw new Error(`mixed currencies (${currencies.join(', ')}): pass --currency ...`)`; test 'refuses a cash flow over mixed currencies without --currency')
- met: 4. Flag documented in the usage text (`'  --currency <code>   Accounts: only this currency. Cashflow: convert every entry into it at its own day\'s rate'`, plus an assertion in test/report/cli.test.ts)

Questions a reviewer would ask:

- Migration version 19 is hard-coded in anchorDayMigration. Is it the next free version, and does it collide with or sort correctly against the webhooks, attachments and notes migrations listed after it?
- Should switching a rule's cadence to monthly re-anchor on the current nextRunOn day?
- Should the opening balance (entries before --from) take part in the mixed-currency check when --currency is absent?
- Is the half-cent rounding difference between negative and positive amounts acceptable to finance?
- Are there other code paths that write next_run_on (imports, bulk updates) and need to set anchor_day?

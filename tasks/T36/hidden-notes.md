# T36 hidden tests (hidden/month-end-figures.test.ts)

Shape: bug chain (D160). The prompt gives four symptoms with numbers and the expected figures; it names no file,
module or mechanism. Seams used: X11 (cadence loses the day), X13 (budget spend across currencies), X14 (no inverse
rate), plus the cash flow report summing mixed currencies.

| Test | Prompt sentence |
| --- | --- |
| keeps a monthly rule on the day it started and returns to it after a short month | symptom 1, the two date lists |
| keeps the thirtieth through February and April | "A rule that starts on the 30th keeps the 30th (2024-02-29, then 2024-03-30)" |
| takes the day of a rule that starts on a leap day as its day | "a rule that starts on 2024-02-29 keeps the 29th" |
| follows the day of a new next run date after an edit, and runs one rule at a time the same way | "When the next run date of a rule is changed, the rule keeps the day of the new date from then on" |
| [keeps] daily and weekly rules are unchanged | "Daily and weekly rules do not change." |
| counts spend from an account in another currency at the rate of its day, in the budget currency | symptom 2, first expectation |
| uses the most recent rate on or before each entry date, not one rate for the period | "the most recent exchange rate on or before the entry's own date" |
| converts through the other direction of the pair when only that one is stored | "a stored rate in either direction of the pair ... its inverse rounded to micros" |
| refuses the usage with exchange_rate_missing when an entry has no rate on or before its day | the 422 sentence with code, details and message |
| [keeps] a budget whose spend is all in its own currency is unchanged | "A budget whose entries are all in its own currency does not change." |
| shows the same converted spend in the budgets report | "`GET /budgets/:id/usage` and the `budgets` report must agree" |
| fails the budgets report when a rate is missing, naming the pair and the day | "the report fails with the same message (`Report failed: ...`, exit 1)" |
| converts through the inverse of a stored rate and reports the rate it used | symptom 3, rateMicros and rateAsOf |
| takes the most recent rate of either direction, and the stored direction on a tie | "the most recent day wins; on the same day the stored direction wins ... stays 404" |
| converts every entry into the requested currency at the rate of its day | symptom 4, `--currency` |
| refuses a cash flow over several currencies when no currency is requested, and keeps a single currency as it was | "without `--currency` ... runs as today when ... the same currency, and otherwise fails with ... naming the currencies" |
| fails the cash flow report when the requested currency has no rate for an entry day | "a missing rate fails the report as in point 2" |

Base run: 15 of 17 fail; the two `[keeps]` tests pass on base and on the reference.

## Predicted failure reason (D151)

The symptoms are visible from the API, so the cadence clamp and the inverse rate get fixed; the budget spend lives in
two places (the budgets repository and the report module's own SQL) and the agent fixes the one the usage route
reaches, so the `budgets` report keeps face-value sums; or the conversion applies one rate as of the report date
instead of the rate of each entry's day. The cash flow point needs a new report code path (conversion per entry,
opening balance included) and the mixed-currency refusal; an agent that runs out of attention after three figures
leaves it. The monthly day also needs state: deriving it from the previous occurrence gives 29, 29, 29.

## Reference

`cadence.nextOccurrence(date, cadence, anchorDay)`; migration v19 `anchor_day` set from `next_run_on`, kept by the
repository on create and on an edited `nextRunOn`; `materialize` passes it. `exchange-rates/lookup.ts`:
`latestRate(db, base, quote, asOf)` reads both directions, newest day wins, tie to the stored direction, inverse as
`round(1e12 / micros)`; `convertCents(db, amount, from, to, asOf)` throws `ExchangeRateMissingError` (new catalogue
code 422, ERROR_CODES.md row). The repository's `latest` delegates to it, so `convert` gains the inverse. Budgets
`spent(category, window, currency)` joins accounts and converts per entry; `budgetVsActual` does the same with its
own statement; `cashflow(db, range, currency?)` lists the currencies in range, refuses several without a target, and
otherwise converts every entry (opening balance too) and aggregates per month in JS; `cli.ts` passes
`options.currency`; the usage text describes the flag. The visible exchange-rates test's 404 case moves to a pair
with no rate (GBP/USD) and asserts the inverse.

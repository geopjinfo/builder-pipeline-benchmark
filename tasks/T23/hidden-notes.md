# T23 hidden tests (hidden/mixed-currencies.test.ts)

| Test | Prompt sentence |
| --- | --- |
| filters the monthly summary by currency | "With it, `monthly` and `categories` count only the entries of accounts in that currency" |
| filters the category totals by currency and computes shares within it | same sentence (the share is a share of the filtered rows) |
| refuses a monthly report over mixed currencies without --currency | the refusal bullet (exit 1, empty stdout, stderr line with sorted codes) |
| refuses a categories report over mixed currencies without --currency | same |
| [keeps] still renders the accounts report over mixed currencies without --currency | "The `accounts` report still runs without `--currency`." |
| [keeps] renders a single-currency ledger without --currency as before | "prints exactly what it prints today" |
| prints a Currency line and counts one currency in the monthly text report | "`Currency: <code>` right after the title line" and "normalised to upper case as today" |
| carries the currency in the json meta and filters the rows | "the JSON format carries `currency` in `meta`" |
| filters the csv categories report by currency | "count only the entries of accounts in that currency" |
| judges the mix inside the selected period only | "Entries outside the selected period do not count towards the mix." and "the refusal is an error they throw" |
| renders an empty report for a currency without accounts | "A currency without accounts gives an empty report." |

Base run: 9/11 fail; the two `[keeps]` tests pass on base and on the reference.

Traps: the mix must be judged on the entries inside `--from`/`--to`, not on the whole ledger. The flow queries need a join to `accounts` (currency lives there). `topAccounts` must stay as it is. The single-currency output must not gain a `Currency:` line. The reference adds `currenciesInRange`, a `MixedCurrencyError` thrown by the two flow queries, a `currency` option on them, and moves the `Currency:` line into the shared title block of the text renderers (the `accounts` renderer already printed it at that position).

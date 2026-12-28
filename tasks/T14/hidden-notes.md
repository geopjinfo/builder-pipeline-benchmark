# T14 hidden tests (hidden/balances-report.test.ts)

| Test | Prompt sentence |
| --- | --- |
| accepts the balances kind with --as-of and --type | "Add a fourth report kind ... `balances [--as-of YYYY-MM-DD] [--type asset\|liability\|income\|expense]`" + "Add the kind and both options to `src/report/args.ts`" |
| rejects a malformed as-of date and an unknown account type | "any other value is an argument error, as is an as-of value that is not `YYYY-MM-DD`" |
| lists the balances kind and both options in the help text | "Add the kind and both options to ... the usage text" |
| sums the entries on or before the as-of date and keeps accounts without entries | "The balance is the sum of the amount cents of the account's entries that occurred on or before the as-of date; the entry count counts the same entries. An account with no entry on or before that date is still listed, with 0 entries and a balance of 0." + the `accountBalances` shape sentence |
| orders rows by balance descending then name and filters by type | "`--type` keeps only the accounts of that type" + "Rows are ordered by balance descending, then by name." |
| renders the text report with the header lines, table and totals per currency | the Text bullet (title, `As of:`, `Generated:`, blank line, columns, right alignment, `Accounts: <n>`, `Total <CODE>: <amount>` in code order) |
| prints the Type line only when a type filter is given and the sentence for an empty report | "the line `Type: <type>` only when a type filter was given" + "When there are no rows, the header lines are followed by the sentence `No accounts found for the selected type.`" |
| renders json with the meta, totals per currency and rows | the JSON bullet |
| renders csv with the header and one line per account | the CSV bullet |
| defaults the as-of date to today from the clock | "The default as-of date is today, taken from the CLI's clock (the UTC date part of `now()`)." |
| runs the balances report in all three formats from the cli with --as-of and --type | "The report renders in all three formats" + the command line in the first sentence |
| [keeps] leaves the other report kinds and contentTypeFor unchanged | "follows the conventions of the other kinds" + "`contentTypeFor` is unchanged." (passes on base and reference by design) |

Base run: 11/12 fail; the one `[keeps]` test passes on base and on the reference.

Notes: the hidden tests seed two extra accounts beside `seedLedger` (a EUR asset account whose balance equals the card's, and an income account without entries) to exercise the name tiebreak, the per-currency totals and the "listed with 0" rule. They import `accountBalances` through a namespace import so the file loads on the base commit and the query tests fail on the assertion rather than on import.

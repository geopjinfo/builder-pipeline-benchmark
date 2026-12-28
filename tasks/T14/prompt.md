Add a fourth report kind to the reporting CLI, `balances`:

```sh
npm run report -- balances [--as-of YYYY-MM-DD] [--type asset|liability|income|expense]
```

The report has one row per account. Each row carries the account name, type, currency, entry count and balance. The balance is the sum of the amount cents of the account's entries that occurred on or before the as-of date; the entry count counts the same entries. An account with no entry on or before that date is still listed, with 0 entries and a balance of 0. The default as-of date is today, taken from the CLI's clock (the UTC date part of `now()`). `--type` keeps only the accounts of that type; any other value is an argument error, as is an as-of value that is not `YYYY-MM-DD`. Rows are ordered by balance descending, then by name.

`parseArgs` puts the two options on the result as `asOf` (string, `YYYY-MM-DD`) and `type`, both `undefined` when not given; `asOf` stays `undefined` there and the CLI fills in today's date.

Add the query as `accountBalances(db, { asOf, type? })` in `src/report/queries.ts`. It returns rows of the shape `{ accountId, name, type, currency, entryCount, balanceCents }`.

The report renders in all three formats and follows the conventions of the other kinds in `src/report/report.ts`:

- Text: the title `Account balances` (also returned by `reportTitle`), the line `As of: <date>`, the line `Type: <type>` only when a type filter was given, the `Generated:` line, a blank line, then a table with the columns `Account`, `Type`, `Currency`, `Entries`, `Balance` (the balance as `formatMoney` renders it, without a currency code; `Entries` and `Balance` right-aligned). After the table a blank line, the line `Accounts: <n>`, then one line per currency in currency-code order: `Total <CODE>: <amount>`, where the amount is formatted with `formatMoney` (no sign prefix, no currency code), like the `Balance` column. When there are no rows, the header lines are followed by a blank line and then the sentence `No accounts found for the selected type.`
- JSON: `kind`, `meta` (with `asOf`, and `type` when given), `totals` as `{ accounts, entryCount, byCurrency }` where `byCurrency` maps each currency code to its total in cents, and `rows`.
- CSV: the header `account_id,name,type,currency,entry_count,balance_cents` and one line per row.

Add the kind and both options to `src/report/args.ts` and the usage text (list `balances` in the kinds list with the same indentation as the other kinds), and list the report in the README "Reports" section. `contentTypeFor` is unchanged. Add tests.

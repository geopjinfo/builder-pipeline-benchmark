Bug in the reporting CLI (`src/report`). A user with a USD checking account and a EUR wallet ran `npm run report -- monthly` and got one total: the report adds cents of different currencies as if they were one. The `categories` report does the same. Only the `accounts` report knows about currencies, through `--currency`, and it reports per account anyway.

Fix it so that amounts in different currencies are never added:

- `--currency <code>` applies to all three report kinds. With it, `monthly` and `categories` count only the entries of accounts in that currency (the `accounts` report already filters its accounts). The code is normalised to upper case as today. A currency without accounts gives an empty report.
- Without `--currency`, when the entries in the selected period (`--from`, `--to`) belong to accounts of more than one currency, `monthly` and `categories` refuse to run: exit code 1, nothing on stdout, and on stderr the line `Report failed: entries in more than one currency (<codes>); use --currency` where `<codes>` lists the currencies in alphabetical order separated by a comma and a space, for example `EUR, USD`. Entries outside the selected period do not count towards the mix. The `accounts` report still runs without `--currency`.
- When the ledger (or the selected period) holds one currency, every report without `--currency` prints exactly what it prints today.
- With `--currency`, the text format of `monthly` and `categories` prints the line `Currency: <code>` right after the title line, where the `accounts` text report already prints it, and the JSON format carries `currency` in `meta` as the `accounts` report already does.
- The query functions in `src/report/queries.ts` take the currency as an option beside `from` and `to`, and the refusal is an error they throw, so other callers of the queries get the same protection.
- Document the rule in `README.md`.

Add tests.

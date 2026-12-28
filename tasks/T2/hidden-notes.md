# T2 hidden tests (hidden/markdown-format.test.ts)

| Test | Prompt sentence |
| --- | --- |
| accepts --format markdown | "`--format markdown` ... must work" |
| accepts -f markdown | "(and `-f markdown`)" |
| returns text/markdown as the content type for markdown | "`contentTypeFor('markdown')` returns `text/markdown`." |
| lists markdown in the help text | "The `--help` text lists the new format." |
| renders the monthly report as a heading, period line and right-aligned table | "a level-2 heading with the report title, one line `Period: <from> to <to>` when a range was given ..., a blank line, then a GitHub-flavoured markdown table with the same columns as the text format, in the same order ... Numeric columns are right-aligned with the `---:` marker." |
| prints the monthly totals as bold labels after a blank line | "After the table, a blank line and the same totals the text format prints, one per line, as `**Label:** value`." |
| renders the categories report with money, percent and totals formatted as the text format | "with money and percent values formatted as the text format formats them" + totals sentence, for `categories` |
| renders the accounts report with the rank column right-aligned and per-type totals | same column/alignment/totals sentences, for `accounts` |
| omits the period line when no range was given | "one line `Period: <from> to <to>` when a range was given" |
| prints the heading and the empty-report sentence for an empty report | "An empty report prints the heading and the sentence the text format prints for an empty report." |
| runs --format markdown for all three report kinds from the cli | "`--format markdown` (and `-f markdown`) must work for all three report kinds" |
| leaves the text, json and csv outputs byte-for-byte unchanged | "Keep the existing formats byte-for-byte unchanged." (fixtures captured from the base code; anchored on the markdown format rendering so it fails on base) |

Base run: 12/12 fail.

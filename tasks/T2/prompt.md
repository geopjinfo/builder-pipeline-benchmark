Add a `markdown` output format to the reporting CLI, beside `text`, `json` and `csv`. `--format markdown` (and `-f markdown`) must work for all three report kinds: `monthly`, `categories` and `accounts`.

The markdown output is: a level-2 heading with the report title, one line `Period: <from> to <to>` when a range was given (same wording as the text format), a blank line, then a GitHub-flavoured markdown table with the same columns as the text format, in the same order, with money and percent values formatted as the text format formats them. Numeric columns are right-aligned with the `---:` marker. After the table, a blank line and the same totals the text format prints, one per line, as `**Label:** value`. An empty report prints the heading and the sentence the text format prints for an empty report.

`contentTypeFor('markdown')` returns `text/markdown`. The `--help` text lists the new format. Keep the existing formats byte-for-byte unchanged. Add tests.

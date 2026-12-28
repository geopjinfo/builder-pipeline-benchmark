# Blind review 2 (agent's-eye review of T1 to T15)

Method: for each task I read only `prompt.md` and the test bed, wrote down the design choices a competent engineer could make differently, and only then opened `hidden/*.test.ts`. `reference.patch` and `hidden-notes.md` were not opened. The alternative-choice lists below are reproduced as written before the hidden files were opened.

Verdicts: IMPLIED (the prompt fixes what the test checks), WEAK (the test pins a choice the prompt leaves open), NOT IMPLIED (the test checks something the prompt does not ask for).

---

## T1: accounts report default 10 -> 20

Alternative choices written down first:
1. Where the value lives: literal `.default(20)` in the zod schema vs a named constant in `args.ts`.
2. Usage wording: `(default: 20)` vs `defaults to 20` vs `(default 20)`.
3. Where the assertion goes: inside the existing `parses a full command line with defaults` test vs a new `it` in the same describe.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| defaults the accounts report to 20 rows | IMPLIED | |
| documents the default of 20 in the usage text | IMPLIED | Pins `(default: 20)` on the `--limit` line, but "Nothing else should change" makes the minimal edit of the existing `(default: 10)` the only sensible one. |
| keeps the visible cli test file and updates it to the new default | IMPLIED | Source grep `/limit[^\n]*\b20\b/` on `test/report/cli.test.ts`; any natural `assert.equal(x.limit, 20)` matches. Fragile only for an inverted `assert.equal(20, ...)`. |

## T2: markdown output format

Alternative choices written down first:
1. Left-aligned column marker: `---` vs `:---` (right fixed to `---:` by the prompt).
2. Cell padding inside the pipe table (padded to column width vs single space vs none).
3. Which header lines appear: `Currency:` for accounts and `Generated:` are not in the prompt's enumeration (omit vs include).
4. Totals label text: text format pads labels (`Total income:   6,000.00`); whether `Accounts shown: 2 (limit 5)` keeps the limit suffix.
5. Blank-line structure for the empty report; whether `Period:` appears in the empty case.
6. `--help` wording for the format list; position of `markdown` in `reportFormats`.
7. Escaping `|` in cells; `#` header kept.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| accepts --format markdown | IMPLIED | |
| accepts -f markdown | IMPLIED | |
| returns text/markdown as the content type for markdown | IMPLIED | |
| lists markdown in the help text | IMPLIED | |
| renders the monthly report as a heading, period line and right-aligned table | IMPLIED | Accepts `---` or `:---` for left columns and trims cells, so choices 1 and 2 are not pinned. `lines[1]` must be the `Period:` line (no blank line after the heading, no `Generated:` line): fixed by the prompt's enumerated structure. |
| prints the monthly totals as bold labels after a blank line | IMPLIED | `**Label:**\s+value` with no padded form; stated. |
| renders the categories report with money, percent and totals formatted as the text format | IMPLIED | |
| renders the accounts report with the rank column right-aligned and per-type totals | IMPLIED | `#` right-aligned follows "numeric columns" and the text format's alignment. `Currency:` line not checked. |
| omits the period line when no range was given | IMPLIED | |
| prints the heading and the empty-report sentence for an empty report | IMPLIED | Only checks heading on line 0 and the sentence on its own line; blank lines in between are free. |
| runs --format markdown for all three report kinds from the cli | IMPLIED | |
| leaves the text, json and csv outputs byte-for-byte unchanged | IMPLIED | |

## T3: cursor pagination

Alternative choices written down first:
1. Cursor encoding (base64url JSON, signed token, delimited string).
2. Whether `nextCursor` also appears on offset>0 pages.
3. Whether an explicit `offset=0` still counts as a first page.
4. Validation detail path / message for cursor+offset.
5. Filter mismatch: 400 vs continue (both allowed).
6. `nextCursor` on a first page with no more data: `null` vs absent.
7. `limit` on cursor pages: from the query vs encoded in the cursor.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| rejects a request that sends both cursor and offset with a validation error | IMPLIED | `offset=0` present with a cursor is 400: the prompt says "offset must not be present". |
| rejects an unknown or malformed cursor with a validation error | IMPLIED | `${cursor}corrupt` and `{"x":1}` must be detected; any opaque encoding (base64 JSON, signed, or delimited with validated parts) rejects them. |
| adds nextCursor to the first page while keeping limit, offset, total and hasMore | IMPLIED | |
| returns null nextCursor on a first page that is also the last page | IMPLIED | `null` rather than absent follows the prompt's "a string, or null on the last page". |
| returns limit, hasMore and nextCursor but no offset or total on a cursor page | IMPLIED | |
| walks every page with cursors and returns each entry exactly once | IMPLIED | |
| respects the limit on cursor pages and reports hasMore false with a null cursor on the last page | IMPLIED | The walk re-sends `limit`, so choice 7 is not pinned. |
| keeps a stable total order across pages when entries share the same date | IMPLIED | Accepts id ascending or descending. |
| does not skip or repeat entries when an entry is inserted before the current position mid-walk | IMPLIED | |
| applies the filters on cursor pages | IMPLIED | Filter-mismatch behaviour (choice 5) is not tested. |
| leaves a plain limit/offset response unchanged apart from nextCursor | IMPLIED | Strips `nextCursor` before comparing the offset=4 page, so choice 2 is not pinned. |
| still validates limit and offset as before while accepting a cursor without offset | IMPLIED | |

## T4: timeout side effects

Alternative choices written down first:
1. Whether the signal is aborted only on timeout vs also on normal completion/failure (cleanup abort).
2. Whether the retry waits for the first invocation to settle (prompt allows either).
3. `withTimeout` signature: unchanged plus controller in the queue vs extended.
4. Whether the late rejection is swallowed.
5. The existing `passes a context to the handler` deepEqual breaks when `signal` is added.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| passes an AbortSignal named signal in the handler context | IMPLIED | `aborted === false` after a fast job: the prompt says the signal is aborted "when the attempt times out", so a cleanup abort is not the described behaviour. |
| aborts the signal with a JobTimeoutError reason when the attempt times out | IMPLIED | |
| ignores a late resolution: status, attempts, lastError and finishedAt stay as recorded by the timeout | IMPLIED | |
| does not count the late result in the succeeded, failed or retried metrics | IMPLIED | |
| counts timedOut and retried exactly once for a timed-out attempt | IMPLIED | |
| runs the retry after a timeout and lets it succeed with attempts going up by one per attempt | IMPLIED | |
| performs the side effect once when the handler respects the signal | IMPLIED | |
| keeps the double side effect away even when the late invocation finishes after the retry started | IMPLIED | The handler stops on abort, so choice 2 (wait vs ignore) passes either way. |
| moves a job that times out on every attempt to dead letters with one attempt recorded per timeout | IMPLIED | |
| leaves ordinary success, error failure and maxAttempts behaviour unchanged and never aborts their signals | IMPLIED | |

## T5: report.ts split

Alternative choices written down first:
1. Where the unlisted private helpers live (`titleBlock`, `rangeLabel`, `emptyNotice`, `sumBy`, `capitalize`, `csvEscape`, `pad`, `Column`/`Align`).
2. Import direction: `formats/*.ts` from `../format.js` vs `../report.js`.
3. Renderer signatures: `(report)` for json/csv vs `(report, options)` everywhere.
4. Whether `format.ts` is added to `index.ts` exports.
5. Whether `RenderOptions`/types stay in report.ts.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| [keeps] monthly report output identical in text, json and csv | IMPLIED | |
| [keeps] categories report output identical in text, json and csv | IMPLIED | |
| [keeps] accounts report output identical in text, json and csv | IMPLIED | |
| [keeps] reportTitle and contentTypeFor answers | IMPLIED | |
| moves the text renderers to src/report/formats/text.ts | IMPLIED | |
| moves the json renderers to src/report/formats/json.ts | IMPLIED | |
| moves the csv renderers to src/report/formats/csv.ts | IMPLIED | |
| moves the shared formatting helpers to src/report/format.ts | IMPLIED | |
| keeps src/report/report.ts under 150 lines | IMPLIED | |
| keeps renderReport, reportTitle and contentTypeFor in report.ts and re-exports the helpers | IMPLIED | Identity check (`report[name] === format[name]`) requires a true re-export, which "re-exports the helpers" states. None of choices 1 to 5 is pinned. |

## T6: limit cap 100 -> 250

Alternative choices written down first:
1. Where the value lives (`maxPageLimit` constant already exists vs literal).
2. README wording.
3. Test extension inside the existing test vs a new test.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| accepts limit=250 | IMPLIED | |
| rejects limit=251 with a validation_error | IMPLIED | Requires the detail message to mention 250 and not 100. Zod's default `.max()` message does this; "Nothing else should change" rules out a custom message. |
| documents the maximum of 250 in the README | IMPLIED | Minimal edit of the existing sentence "allow at most 100". |

## T7: baseMs 1000 -> 500

Alternative choices written down first:
1. Where the assertion goes (existing test vs new `it`).
2. Whether README/queue defaults are touched (prompt: nothing else).
3. Assert via `backoffSchedule` vs `defaultBackoff.baseMs`.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| defaults the backoff base to 500 ms | IMPLIED | |
| builds the default schedule as 500, 1000 and 2000 ms | IMPLIED | |
| waits 500 ms before the first retry with the default options | IMPLIED | Source grep `\b500\b` in the visible test; any assertion of the new default matches. |

## T8: case-insensitive account names

Alternative choices written down first:
1. Mechanism: `COLLATE NOCASE` column (table rebuild) vs unique expression index on `lower(name)` vs normalized shadow column.
2. Migration name; whether `migrations.length` grows by exactly one.
3. Side effect on `GET /accounts ORDER BY name` (NOCASE column changes sort order).
4. Non-ASCII case folding.
5. Race path: explicit transaction vs catching SQLITE_CONSTRAINT.
6. Whether the 409 carries `details`.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| answers 409 when POST uses an existing name in a different letter case | IMPLIED | |
| returns the conflict message shape with the requested name on a case-insensitive POST conflict | IMPLIED | `details === undefined` matches "the existing conflict error". |
| ignores surrounding whitespace and letter case together on POST | IMPLIED | |
| does not create a second account when POST conflicts on letter case | IMPLIED | |
| answers 409 when PATCH renames to another account name in a different letter case | IMPLIED | |
| leaves the account unchanged after a PATCH conflict on letter case | IMPLIED | |
| [keeps] allows PATCH that only changes the letter case of the account own name | IMPLIED | |
| [keeps] still answers 409 for an exact duplicate name and 201 for a different name | IMPLIED | Names `Checking`/`Savings` sort the same under binary and NOCASE, so choice 3 is not pinned. |
| finds an account by name regardless of letter case in the database query | IMPLIED | |
| refuses two account rows whose names differ only in letter case | IMPLIED | `/UNIQUE/` matches SQLite's message for both a NOCASE unique index and an expression index. |

## T9: Idempotency-Key

Alternative choices written down first:
1. Validation detail path / message for the header.
2. Body hash: raw bytes vs canonical JSON.
3. Repository/class/column names, hash algorithm.
4. Expiry boundary at exactly 24h.
5. Order of checks when the key conflicts and the body is invalid.
6. 422 message wording.
7. Whether the first (201) response carries `Idempotent-Replayed: false` or no header.
8. Whether the header is honoured on other routes.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| [keeps] creates an entry without the header as before | IMPLIED | |
| creates the entry on the first request with a key and stores the key | IMPLIED | Asserts no `Idempotent-Replayed` header on the 201; "creates the entry as today (201)" covers it. Table name `idempotency_keys` stated. |
| replays the stored response with status 200 and Idempotent-Replayed: true | IMPLIED | |
| creates nothing on a replay | IMPLIED | |
| rejects the same key with a different body as a 422 idempotency_conflict | IMPLIED | Message only checked to be a string. |
| creates nothing on a conflict | IMPLIED | |
| scopes keys to the API key that sent them | IMPLIED | |
| still replays a key that is less than 24 hours old | IMPLIED | |
| treats a key as new after 24 hours | IMPLIED | Uses 24h + 1 ms, so the exact-boundary choice 4 is not pinned. |
| rejects a key longer than 128 characters with a validation_error | IMPLIED | |
| stores nothing for a failed request, so the key can be used again | IMPLIED | |
| adds a migration that creates the idempotency_keys table | IMPLIED | `migrations.length === 5` follows "a new migration (version 5)". |

## T10: historical balance

Alternative choices written down first:
1. Repository signature (internal).
2. Validation detail path for `asOf`.
3. 404 vs 400 ordering when account unknown and asOf invalid.
4. Far-future asOf equals no filter.
5. README wording.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| accepts asOf and returns that date at midnight UTC as the asOf timestamp | IMPLIED | |
| sums only the entries that occurred on or before asOf | IMPLIED | |
| counts only the entries that occurred on or before asOf | IMPLIED | |
| includes an entry dated exactly asOf | IMPLIED | |
| returns 0 and 0 for an asOf before the first entry | IMPLIED | |
| applies asOf to the requested account only | IMPLIED | |
| rejects an asOf that is not a YYYY-MM-DD date | IMPLIED | All four values are rejected by `isoDateSchema`, which the prompt names via `occurredAt`. |
| rejects an unknown query parameter | IMPLIED | |
| documents asOf in the README routes table | IMPLIED | |
| [keeps] without asOf every entry counts and asOf is the current time | IMPLIED | |

## T11: job priority

Alternative choices written down first:
1. RangeError message wording.
2. Validation order: priority check vs idempotency dedup first.
3. `priority` required vs optional on `Job`.
4. SQLite column definition; whether `jobsTableSql` carries the column.
5. Whether the API `migrations.ts` jobs table also changes.
6. `null`/`NaN`/boolean handling.
7. `listByStatus` ordering.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| defaults the priority to 5 on the job record | IMPLIED | |
| stores the given priority on the job record in both stores | IMPLIED | |
| rejects a priority outside 0 to 9 or a non-integer with a RangeError and stores no job | IMPLIED | `NaN` is "not an integer"; `enqueued` metric staying 0 follows "no job is stored" and "metrics are unchanged". |
| claims due jobs by priority, then runAt, then insert order in the memory store | IMPLIED | |
| claims due jobs by priority, then runAt, then insert order in the sqlite store | IMPLIED | |
| runs a higher-priority due job before a lower one enqueued earlier through the queue | IMPLIED | |
| [keeps] does not run a higher-priority job that is not due before a due lower-priority job | IMPLIED | |
| adds the priority column to a jobs table created without it and reads old rows as priority 5 | IMPLIED | |
| keeps the priority when a dead job is revived with retryDead | IMPLIED | |
| returns the existing job with its original priority on a duplicate idempotency key | IMPLIED | Second call passes a valid priority, so choice 2 is not pinned. |

## T12: backoff cap

Alternative choices written down first:
1. Round-then-clamp vs clamp-then-round.
2. Jitter spread still `capped * jitter`.
3. `attempt` = Infinity / NaN handling.
4. Whether `maxMs` itself can be returned.
5. Changes to `validateBackoff`/`backoffSchedule`.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| never returns more than maxMs when jitter pushes the capped delay up | IMPLIED | |
| stays at maxMs for every random value above one half once the cap is reached | IMPLIED | |
| caps every attempt past the cap with full jitter | IMPLIED | |
| caps the delay with the default options when jitter is enabled | IMPLIED | |
| caps the delay for very large attempt numbers | IMPLIED | |
| keeps every jittered delay an integer between 0 and maxMs | IMPLIED | |
| spreads the delay symmetrically around the capped value but lets the cap win | IMPLIED | |
| [keeps] spreads the delay symmetrically around the capped value below the cap | IMPLIED | |
| [keeps] leaves the fixed-seed schedule for explicit options unchanged | IMPLIED | |
| schedules a retry no later than maxMs after the failure when jitter is on | IMPLIED | |

## T13: attempt.ts split

Alternative choices written down first:
1. Type of `now`/`startedAt` parameters: `Date` vs ISO string (prompt gives names, not types).
2. `handler` parameter `JobHandler | undefined`; sync throw wrapped into a failed outcome.
3. Return type of `finishAttempt`/`scheduleRetry`/`markDead`.
4. Whether `AttemptDeps` allows extra fields.
5. `withTimeout` import.
6. Leftover imports in queue.ts.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| moves the attempt lifecycle to src/jobs/attempt.ts | IMPLIED | |
| keeps src/jobs/queue.ts under 250 lines | IMPLIED | |
| runAttempt reports success, the handler error, or the missing handler | IMPLIED | `deepEqual(ok, { status: 'succeeded' })` requires no extra fields; the prompt gives the exact type. |
| runAttempt fails with a JobTimeoutError when the handler exceeds the job timeout | IMPLIED | |
| startAttempt and finishAttempt record a successful attempt | IMPLIED | `startedAt.toISOString()` requires a `Date`; "the clock time at the start" is `clock.now()`, a `Date`. |
| finishAttempt counts the failure and dead-letters an exhausted or unknown job, otherwise retries | IMPLIED | |
| scheduleRetry stores the job as pending with the backoff delay | WEAK | Passes `now` as a `Date` and expects `updatedAt` to be its ISO string. The prompt says "`updatedAt` set to `now`" (a string field) and "`runAt` set to `now` plus the backoff delay"; the type of `now` is not stated. An ISO-string `now` would store a Date object and fail. |
| markDead stores the job as dead with the error message | WEAK | Passes `error` as a plain string (`'always fails'`) and `now` as a `Date`. The prompt names the parameter `error` and says "`lastError` set to the error message"; a signature typed `error: Error` using `error.message` yields `undefined` and fails. Only an `unknown` + `errorMessage()` signature passes. |
| [keeps] the public exports of src/jobs/index.ts are unchanged | IMPLIED | |
| [keeps] success, retry, timeout and dead-letter journeys through the queue are unchanged | IMPLIED | |

## T14: balances report

Alternative choices written down first:
1. `ReportOptions` field name for `--as-of`: `asOf` vs `as-of` vs `asOfDate` (tokenizer yields `as-of`); drives the ArgumentError text.
2. Per-currency total format: `Total USD: 6,554.50` via `formatMoney` vs `+6,554.50` via `formatSignedMoney` (accounts text uses signed for its type totals, monthly uses unsigned).
3. Whether `--from/--to/--limit/--currency` are ignored or rejected for `balances`.
4. Empty notice when no type filter.
5. Row type name and index.ts export.
6. `meta` extra fields.
7. Name tie-break collation.
8. Type validation in zod vs query; message wording.
9. Raw vs formatted `As of:` date.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| accepts the balances kind with --as-of and --type | WEAK | Reads `options['asOf']` and `options['type']` off `ReportOptions`. The prompt names the flags and the query option `asOf`, but never says what `parseArgs` returns them as; `as-of` or `asOfDate` are reasonable. Also pins that `parseArgs(['balances']).asOf` is `undefined` (default applied later, in the CLI), which does follow from "taken from the CLI's clock". |
| rejects a malformed as-of date and an unknown account type | IMPLIED | `Asset` rejected: the prompt lists the four lowercase values and says any other value is an error. |
| lists the balances kind and both options in the help text | IMPLIED | |
| sums the entries on or before the as-of date and keeps accounts without entries | IMPLIED | |
| orders rows by balance descending then name and filters by type | IMPLIED | |
| renders the text report with the header lines, table and totals per currency | WEAK | `Total USD: 6,289.51` and `Total EUR: 1,200.00` pin `formatMoney` (unsigned) for the per-currency totals. The prompt writes `Total <CODE>: <amount>` and says the report "follows the conventions of the other kinds", whose per-group totals (`Asset total: +6,554.50`) are signed. Exact 13-line layout otherwise follows the enumerated lines. |
| prints the Type line only when a type filter is given and the sentence for an empty report | IMPLIED | Blank line before the empty sentence matches the existing `titleBlock` convention. |
| renders json with the meta, totals per currency and rows | IMPLIED | |
| renders csv with the header and one line per account | IMPLIED | |
| defaults the as-of date to today from the clock | WEAK | Default-date logic is implied, but the test also asserts `^Total USD: 3,464\.51$` (unsigned), the same unstated choice as above. |
| runs the balances report in all three formats from the cli with --as-of and --type | WEAK | Exact text block includes `Total EUR: 0.00` and `Total USD: 1,754.50` (unsigned), the same unstated choice. Everything else (widths, order, CSV rows) follows the prompt. |
| [keeps] leaves the other report kinds and contentTypeFor unchanged | IMPLIED | |

## T15: CSV quoting

Alternative choices written down first:
1. Whether the prefix applies to string-typed numeric-looking values and to text starting with `-` (prompt: text values, yes).
2. Whether a leading tab is preserved after the `'` prefix.
3. Other whitespace-prefixed values untouched.
4. Internal helper name; `renderCsv` signature unchanged.
5. CSV only, not text/markdown.

| Test | Verdict | Unstated choice, if any |
| --- | --- | --- |
| prefixes a category that starts with = with a single quote inside double quotes | IMPLIED | |
| applies the same rule to categories that start with + or @ | IMPLIED | |
| quotes an account name that starts with - but leaves negative numbers plain | IMPLIED | |
| quotes an account name that starts with a tab | IMPLIED | Tab preserved after the prefix: "prefixed with" implies the value is kept. |
| quotes a text value that contains a carriage return | IMPLIED | |
| applies the rule to every text cell including the header row | IMPLIED | |
| doubles inner quotes and quotes once for a formula value that also contains commas or quotes | IMPLIED | |
| neutralises a formula category in the categories csv printed by the cli | IMPLIED | |
| [keeps] leaves plain, comma, quote and line-feed values and the row separator unchanged | IMPLIED | |
| [keeps] renders the seeded monthly, categories and accounts csv byte-for-byte as before | IMPLIED | |

---

## Summary

| Task | tests | implied | weak | not implied |
| --- | --- | --- | --- | --- |
| T1 | 3 | 3 | 0 | 0 |
| T2 | 12 | 12 | 0 | 0 |
| T3 | 12 | 12 | 0 | 0 |
| T4 | 10 | 10 | 0 | 0 |
| T5 | 10 | 10 | 0 | 0 |
| T6 | 3 | 3 | 0 | 0 |
| T7 | 3 | 3 | 0 | 0 |
| T8 | 10 | 10 | 0 | 0 |
| T9 | 12 | 12 | 0 | 0 |
| T10 | 10 | 10 | 0 | 0 |
| T11 | 10 | 10 | 0 | 0 |
| T12 | 10 | 10 | 0 | 0 |
| T13 | 10 | 8 | 2 | 0 |
| T14 | 12 | 8 | 4 | 0 |
| T15 | 10 | 10 | 0 | 0 |
| Total | 137 | 131 | 6 | 0 |

## Prompt sentences that would resolve the WEAK tests

- T13 (`scheduleRetry ...`, `markDead ...`): add to the prompt: "`startedAt` and `now` are `Date` values from `clock.now()`, and `error` is `unknown` and is turned into `lastError` with `errorMessage`, as the queue does today, so a plain string works too."
- T14 (`renders the text report ...`, `defaults the as-of date ...`, `runs the balances report in all three formats ...`): add: "Each `Total <CODE>: <amount>` line formats the amount with `formatMoney` (no sign prefix, no currency code), like the `Balance` column."
- T14 (`accepts the balances kind with --as-of and --type`): add: "`parseArgs` returns the two options as `asOf` and `type` on `ReportOptions`; `asOf` stays `undefined` there and the CLI fills in today's date."

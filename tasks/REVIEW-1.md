# Blind review 1 (REQ-1915)

Reviewer 1. Read per task: `prompt.md`, `scope.json`, `hidden/*.test.ts` only. `reference.patch` and `hidden-notes.md` were not opened.

Verdicts: IMPLIED (a careful engineer reading the prompt writes code that passes), WEAK (passes only under one of several reasonable readings, or depends on a detail the prompt does not state), NOT IMPLIED (the prompt does not ask for it). Tests marked `[keeps]` check existing behaviour the prompt says must stay; they are IMPLIED when the prompt says so.

Leak check: no prompt contains the words hidden, benchmark, kit, an arm name, or a hidden test's name (grep over all `prompt.md`, case-insensitive). Prompts that name a visible test file (`test/report/cli.test.ts`, `test/api/entries.test.ts`, `test/jobs/backoff.test.ts`) name the file the ticket asks to edit, not a hidden test.

## Summary

| Task | tests | implied | weak | not implied |
|---|---|---|---|---|
| T1 | 3 | 2 | 1 | 0 |
| T2 | 12 | 12 | 0 | 0 |
| T3 | 12 | 12 | 0 | 0 |
| T4 | 10 | 10 | 0 | 0 |
| T5 | 10 | 10 | 0 | 0 |
| T6 | 3 | 1 | 2 | 0 |
| T7 | 3 | 3 | 0 | 0 |
| T8 | 10 | 10 | 0 | 0 |
| T9 | 12 | 12 | 0 | 0 |
| T10 | 10 | 9 | 1 | 0 |
| T11 | 10 | 10 | 0 | 0 |
| T12 | 10 | 10 | 0 | 0 |
| T13 | 10 | 8 | 2 | 0 |
| T14 | 12 | 9 | 3 | 0 |
| T15 | 10 | 10 | 0 | 0 |
| **Total** | **137** | **128** | **9** | **0** |

Every `hidden/` file count matches `scope.json.hiddenCount`.

WEAK tests I think must be fixed before the batch (prompt sentence or test change): T13 markDead string error, T13 startedAt type, T14 option field names, T14 blank line before empty sentence, T6 error message. The other four WEAK (T1, T6 README phrase, T10 README row, T14 usage layout) are low risk and can stay if the authors accept the regex.

## T1 (trivial, report) — `hidden/default-limit.test.ts`

| Test | Verdict | Why |
|---|---|---|
| defaults the accounts report to 20 rows | IMPLIED | Prompt: change the default to 20. |
| documents the default of 20 in the usage text | IMPLIED | Prompt: update the usage text that documents the default; regex only requires the existing `(default: N)` form with the number changed. |
| keeps the visible cli test file and updates it to the new default | WEAK | Regex `/limit[^\n]*\b20\b/` needs `limit` and `20` on one line; an assertion split over lines, or one named differently, passes the prompt but fails this. Low risk. |

## T2 (feature, report) — `hidden/markdown-format.test.ts`

| Test | Verdict | Why |
|---|---|---|
| accepts --format markdown | IMPLIED | Prompt: `--format markdown` must work; `--format=` form follows the existing parser. |
| accepts -f markdown | IMPLIED | Prompt names `-f markdown`. |
| returns text/markdown as the content type for markdown | IMPLIED | Stated verbatim. |
| lists markdown in the help text | IMPLIED | Prompt: `--help` lists the new format. |
| renders the monthly report as a heading, period line and right-aligned table | IMPLIED | Prompt enumerates heading, period line, blank line, table, columns, `---:` on numeric columns, text-format money formatting. |
| prints the monthly totals as bold labels after a blank line | IMPLIED | Prompt: blank line, then same totals as text, one per line, as `**Label:** value`. |
| renders the categories report with money, percent and totals formatted as the text format | IMPLIED | Same prompt bullets applied to categories. |
| renders the accounts report with the rank column right-aligned and per-type totals | IMPLIED | `#` is a numeric column; totals are the text format's. |
| omits the period line when no range was given | IMPLIED | Prompt: period line only when a range was given. |
| prints the heading and the empty-report sentence for an empty report | IMPLIED | Stated verbatim; no table is the natural reading. |
| runs --format markdown for all three report kinds from the cli | IMPLIED | Prompt: must work for all three kinds; `-n 1` is an existing option. |
| leaves the text, json and csv outputs byte-for-byte unchanged | IMPLIED | Prompt: keep existing formats byte-for-byte unchanged. |

## T3 (feature, api) — `hidden/cursor-pagination.test.ts`

| Test | Verdict | Why |
|---|---|---|
| rejects a request that sends both cursor and offset with a validation error | IMPLIED | Prompt: both present is a 400 `validation_error`; `offset=0` is still present. |
| rejects an unknown or malformed cursor with a validation error | IMPLIED | Prompt: unknown or malformed cursor is a 400 `validation_error` ("unknown" requires the server to recognise its own cursors, which a suffix-corrupted one is not). |
| adds nextCursor to the first page while keeping limit, offset, total and hasMore | IMPLIED | Stated verbatim. |
| returns null nextCursor on a first page that is also the last page | IMPLIED | Prompt: `nextCursor` is `null` on the last page. |
| returns limit, hasMore and nextCursor but no offset or total on a cursor page | IMPLIED | Stated verbatim; data shape unchanged. |
| walks every page with cursors and returns each entry exactly once | IMPLIED | Prompt: each entry exactly once; order unchanged (existing newest-first). |
| respects the limit on cursor pages and reports hasMore false with a null cursor on the last page | IMPLIED | `limit`, `hasMore`, `null` on last page are all stated. |
| keeps a stable total order across pages when entries share the same date | IMPLIED | Prompt: `id` tiebreak so the order is total and stable; test accepts either id direction. |
| does not skip or repeat entries when an entry is inserted before the current position mid-walk | IMPLIED | Prompt's last behaviour bullet. |
| applies the filters on cursor pages | IMPLIED | Prompt: existing filters apply to cursor requests. |
| leaves a plain limit/offset response unchanged apart from nextCursor | IMPLIED | Prompt's closing sentence; default `limit` 20 is existing. |
| still validates limit and offset as before while accepting a cursor without offset | IMPLIED | Existing validation kept; cursor + limit is the normal request. |

## T4 (bugfix, jobs) — `hidden/timeout-side-effects.test.ts`

| Test | Verdict | Why |
|---|---|---|
| passes an AbortSignal named signal in the handler context | IMPLIED | Prompt: `JobContext` carries an `AbortSignal` named `signal`; the rest of the context is unchanged. |
| aborts the signal with a JobTimeoutError reason when the attempt times out | IMPLIED | Stated verbatim; `pending`/`attempts 1`/`timed out` are today's timeout bookkeeping. |
| ignores a late resolution: status, attempts, lastError and finishedAt stay as recorded by the timeout | IMPLIED | Prompt's second bullet lists exactly these fields. |
| does not count the late result in the succeeded, failed or retried metrics | IMPLIED | Prompt's second bullet names these metrics. |
| counts timedOut and retried exactly once for a timed-out attempt | IMPLIED | Prompt: the timeout is counted once, the late settlement adds nothing. `started` is an existing metric. |
| runs the retry after a timeout and lets it succeed with attempts going up by one per attempt | IMPLIED | Prompt: attempts goes up by exactly one per attempt; fresh signal follows from a signal per attempt. |
| performs the side effect once when the handler respects the signal | IMPLIED | The bug the prompt describes. |
| keeps the double side effect away even when the late invocation finishes after the retry started | IMPLIED | Same requirement; handler stops on abort as the prompt intends. |
| moves a job that times out on every attempt to dead letters with one attempt recorded per timeout | IMPLIED | Prompt: `maxAttempts` behaviour unchanged, one attempt per timeout, signal aborted with `JobTimeoutError` each time. |
| leaves ordinary success, error failure and maxAttempts behaviour unchanged and never aborts their signals | IMPLIED | Prompt's fourth bullet; non-timeout signals are never aborted. |

## T5 (refactor, report) — `hidden/behaviour.test.ts`, `hidden/structure.test.ts`

| Test | Verdict | Why |
|---|---|---|
| [keeps] monthly report output identical in text, json and csv | IMPLIED | Prompt: every output byte-for-byte identical. |
| [keeps] categories report output identical in text, json and csv | IMPLIED | Same. |
| [keeps] accounts report output identical in text, json and csv | IMPLIED | Same. |
| [keeps] reportTitle and contentTypeFor answers | IMPLIED | Prompt: `reportTitle` and `contentTypeFor` stay in report.ts, no behaviour change. |
| moves the text renderers to src/report/formats/text.ts | IMPLIED | Path and the three export names are stated. |
| moves the json renderers to src/report/formats/json.ts | IMPLIED | Same. |
| moves the csv renderers to src/report/formats/csv.ts | IMPLIED | Same. |
| moves the shared formatting helpers to src/report/format.ts | IMPLIED | Path and the seven helper names are stated. |
| keeps src/report/report.ts under 150 lines | IMPLIED | Stated verbatim. |
| keeps renderReport, reportTitle and contentTypeFor in report.ts and re-exports the helpers | IMPLIED | Stated verbatim; identity check follows from "re-exports". |

## T6 (trivial, api) — `hidden/max-page-limit.test.ts`

| Test | Verdict | Why |
|---|---|---|
| accepts limit=250 | IMPLIED | Stated verbatim. |
| rejects limit=251 with a validation_error | WEAK | Status and code are stated, but the test also requires `details[0].message` to contain `250` and not `100`; the prompt says nothing about the message. Passes only if the schema's default message carries the bound and no custom message exists. |
| documents the maximum of 250 in the README | WEAK | Regex requires the literal phrase `allow at most 250`; the prompt says "update the README sentence" but not to keep its wording. |

## T7 (trivial, jobs) — `hidden/default-backoff.test.ts`

| Test | Verdict | Why |
|---|---|---|
| defaults the backoff base to 500 ms | IMPLIED | Prompt: base 500; factor and jitter unchanged ("nothing else should change"). |
| builds the default schedule as 500, 1000 and 2000 ms | IMPLIED | Prompt gives these three delays. |
| waits 500 ms before the first retry with the default options | IMPLIED | Prompt: first retry waits 500 ms; add an assertion to the visible test (any `500` in the file satisfies the regex). |

## T8 (bugfix, api) — `hidden/account-name-case.test.ts`

| Test | Verdict | Why |
|---|---|---|
| answers 409 when POST uses an existing name in a different letter case | IMPLIED | Stated verbatim. |
| returns the conflict message shape with the requested name on a case-insensitive POST conflict | IMPLIED | Prompt gives code, exact message with the trimmed request name, and "the existing conflict error" (no `details`). |
| ignores surrounding whitespace and letter case together on POST | IMPLIED | Prompt: ` checking ` is the same name. |
| does not create a second account when POST conflicts on letter case | IMPLIED | Prompt: no account is created. |
| answers 409 when PATCH renames to another account name in a different letter case | IMPLIED | Stated verbatim with the same error shape. |
| leaves the account unchanged after a PATCH conflict on letter case | IMPLIED | Prompt: the account is not changed (so `updatedAt` too). |
| [keeps] allows PATCH that only changes the letter case of the account own name | IMPLIED | Prompt's fourth bullet. |
| [keeps] still answers 409 for an exact duplicate name and 201 for a different name | IMPLIED | Existing behaviour the fix must keep. |
| finds an account by name regardless of letter case in the database query | IMPLIED | Prompt: `AccountRepository.findByName` finds regardless of case. |
| refuses two account rows whose names differ only in letter case | IMPLIED | Prompt: the database itself refuses such rows; a unique index or NOCASE column both raise `UNIQUE constraint failed`. |

## T9 (feature, api) — `hidden/idempotent-entries.test.ts`

| Test | Verdict | Why |
|---|---|---|
| [keeps] creates an entry without the header as before | IMPLIED | Prompt: a request without the header behaves exactly as before. |
| creates the entry on the first request with a key and stores the key | IMPLIED | Prompt: first request creates (201) and stores; table name `idempotency_keys` is given. |
| replays the stored response with status 200 and Idempotent-Replayed: true | IMPLIED | Stated verbatim. |
| creates nothing on a replay | IMPLIED | Stated verbatim. |
| rejects the same key with a different body as a 422 idempotency_conflict | IMPLIED | Status, code and error shape are stated; no replay header on a conflict follows. |
| creates nothing on a conflict | IMPLIED | Stated verbatim. |
| scopes keys to the API key that sent them | IMPLIED | Stated verbatim; `apiKeys.issue` and `x-api-key` are existing. |
| still replays a key that is less than 24 hours old | IMPLIED | Prompt: expires 24 hours after storage, application clock. |
| treats a key as new after 24 hours | IMPLIED | Prompt: an expired key creates again, is stored again and does not conflict with the old body. |
| rejects a key longer than 128 characters with a validation_error | IMPLIED | Prompt: 1 to 128 characters; longer is a 400 and creates nothing. |
| stores nothing for a failed request, so the key can be used again | IMPLIED | Stated verbatim. |
| adds a migration that creates the idempotency_keys table | IMPLIED | Prompt: new migration version 5 creating `idempotency_keys`. |

## T10 (feature, api) — `hidden/historical-balance.test.ts`

| Test | Verdict | Why |
|---|---|---|
| accepts asOf and returns that date at midnight UTC as the asOf timestamp | IMPLIED | Prompt gives the exact example format. |
| sums only the entries that occurred on or before asOf | IMPLIED | Stated verbatim. |
| counts only the entries that occurred on or before asOf | IMPLIED | Stated verbatim. |
| includes an entry dated exactly asOf | IMPLIED | Stated verbatim. |
| returns 0 and 0 for an asOf before the first entry | IMPLIED | Stated verbatim; response shape is today's. |
| applies asOf to the requested account only | IMPLIED | The route is per account. |
| rejects an asOf that is not a YYYY-MM-DD date | IMPLIED | Prompt: validated like `occurredAt`; a full timestamp is not `YYYY-MM-DD`. |
| rejects an unknown query parameter | IMPLIED | Stated verbatim. |
| documents asOf in the README routes table | WEAK | Requires `asOf` on the same README line that contains the literal `` `/accounts/:id/balance` `` with backticks; the prompt says "routes table" but not that the mention must sit in that row or that the path is written that way. |
| [keeps] without asOf every entry counts and asOf is the current time | IMPLIED | Prompt's third paragraph. |

## T11 (feature, jobs) — `hidden/job-priority.test.ts`

| Test | Verdict | Why |
|---|---|---|
| defaults the priority to 5 on the job record | IMPLIED | Stated verbatim. |
| stores the given priority on the job record in both stores | IMPLIED | Prompt: `Job.priority`, readable from `enqueue`, `getJob`, either store. |
| rejects a priority outside 0 to 9 or a non-integer with a RangeError and stores no job | IMPLIED | Stated verbatim; a rejected enqueue counting as `enqueued` would contradict "no job is stored" and "metrics unchanged". |
| claims due jobs by priority, then runAt, then insert order in the memory store | IMPLIED | Prompt gives the three-key order and the not-due rule. |
| claims due jobs by priority, then runAt, then insert order in the sqlite store | IMPLIED | Same; test sets `createdAt` in insert order so either tiebreak implementation passes. |
| runs a higher-priority due job before a lower one enqueued earlier through the queue | IMPLIED | Prompt's example sentence. |
| [keeps] does not run a higher-priority job that is not due before a due lower-priority job | IMPLIED | Stated verbatim. |
| adds the priority column to a jobs table created without it and reads old rows as priority 5 | IMPLIED | Prompt: when the store opens such a database it adds the column; old rows read 5. Column must exist right after construction, which "opens" implies. |
| keeps the priority when a dead job is revived with retryDead | IMPLIED | Stated verbatim. |
| returns the existing job with its original priority on a duplicate idempotency key | IMPLIED | Stated verbatim; `deduplicated` metric and `created` flag are existing. |

## T12 (bugfix, jobs) — `hidden/backoff-cap.test.ts`

| Test | Verdict | Why |
|---|---|---|
| never returns more than maxMs when jitter pushes the capped delay up | IMPLIED | The prompt's own example (attempt 5, random 1, must return 1000). |
| stays at maxMs for every random value above one half once the cap is reached | IMPLIED | Prompt: never exceeds `maxMs`; a positive offset at the cap is clamped. |
| caps every attempt past the cap with full jitter | IMPLIED | Prompt: holds for every attempt number. |
| caps the delay with the default options when jitter is enabled | IMPLIED | Prompt: holds for the default options with jitter enabled. |
| caps the delay for very large attempt numbers | IMPLIED | Prompt: including very large ones (so no Infinity/NaN leak). |
| keeps every jittered delay an integer between 0 and maxMs | IMPLIED | Prompt: never above `maxMs`, never below 0, integer. |
| spreads the delay symmetrically around the capped value but lets the cap win | IMPLIED | The prompt's attempt-4 values (400, 800, 1000). |
| [keeps] spreads the delay symmetrically around the capped value below the cap | IMPLIED | Prompt: delays below the cap do not change. |
| [keeps] leaves the fixed-seed schedule for explicit options unchanged | IMPLIED | Prompt: `backoffSchedule` values for the default options stay. |
| schedules a retry no later than maxMs after the failure when jitter is on | IMPLIED | Prompt's motivation sentence (queue uses the delay); exact +1 s steps follow from `maxMs` 1000 and the clamp. |

## T13 (refactor, jobs) — `hidden/attempt-module.test.ts`

| Test | Verdict | Why |
|---|---|---|
| moves the attempt lifecycle to src/jobs/attempt.ts | IMPLIED | The five export names are stated. |
| keeps src/jobs/queue.ts under 250 lines | IMPLIED | Stated verbatim. |
| runAttempt reports success, the handler error, or the missing handler | IMPLIED | All three outcomes are specified, including `UnknownJobTypeError` for the type. |
| runAttempt fails with a JobTimeoutError when the handler exceeds the job timeout | IMPLIED | Stated verbatim (`withTimeout`, `JobTimeoutError`). |
| startAttempt and finishAttempt record a successful attempt | WEAK | Test calls `started.startedAt.toISOString()`, so `startedAt` must be a `Date`; the prompt says only "the clock time at the start", which an engineer may store as an ISO string (every stored field in the prompt is an ISO string). Everything else in the test is stated. |
| finishAttempt counts the failure and dead-letters an exhausted or unknown job, otherwise retries | IMPLIED | Prompt's failure branch, including `timedOut` only for `JobTimeoutError`. |
| scheduleRetry stores the job as pending with the backoff delay | IMPLIED | Fields, `runAt` = now + `backoffDelay`, `retried` counter all stated; `failed` not counted here follows from the split. |
| markDead stores the job as dead with the error message | WEAK | Test passes the plain string `'always fails'` as `error`; the prompt says `error` and "the error message", which reads as an `Error`. `error.message` on a string gives `undefined` and fails; only an implementation that accepts `unknown` and stringifies passes. |
| [keeps] the public exports of src/jobs/index.ts are unchanged | IMPLIED | Prompt: every public export of `index.ts` stays, new module not added. |
| [keeps] success, retry, timeout and dead-letter journeys through the queue are unchanged | IMPLIED | Prompt: every stored job, metric, log and return value identical. |

## T14 (feature, report) — `hidden/balances-report.test.ts`

| Test | Verdict | Why |
|---|---|---|
| accepts the balances kind with --as-of and --type | WEAK | Requires the parsed options to be named `asOf` and `type`; the prompt names the flags and the query signature (`{ asOf, type? }`) but never the fields on the parsed options object. |
| rejects a malformed as-of date and an unknown account type | IMPLIED | Prompt: any other type value and a non-`YYYY-MM-DD` date are argument errors (`ArgumentError` is the existing class). |
| lists the balances kind and both options in the help text | WEAK | Requires `balances` at the start of a line after exactly two spaces; the prompt asks to add the kind to the usage text but not the layout. Passes if the engineer copies the existing kinds' layout. |
| sums the entries on or before the as-of date and keeps accounts without entries | IMPLIED | Stated verbatim, including the 0/0 row. |
| orders rows by balance descending then name and filters by type | IMPLIED | Stated verbatim. |
| renders the text report with the header lines, table and totals per currency | IMPLIED | Title, `As of:` line, `Generated:` line, blank, columns, `formatMoney` without code, `Accounts:` and `Total <CODE>:` lines in code order are all stated. |
| prints the Type line only when a type filter is given and the sentence for an empty report | WEAK | Test requires a blank line between the header lines and `No accounts found for the selected type.`; the prompt says "the header lines are followed by the sentence" and only "follows the conventions of the other kinds" hints at the blank line. |
| renders json with the meta, totals per currency and rows | IMPLIED | `kind`, `meta` (`asOf`, `type` when given), `totals` shape, `rows` are stated. |
| renders csv with the header and one line per account | IMPLIED | Header given verbatim. |
| defaults the as-of date to today from the clock | IMPLIED | Prompt: UTC date part of the CLI clock's `now()`. |
| runs the balances report in all three formats from the cli with --as-of and --type | IMPLIED | Column widths follow the existing `renderTable`; trailing newline is the CLI's existing convention. |
| [keeps] leaves the other report kinds and contentTypeFor unchanged | IMPLIED | Prompt: `contentTypeFor` unchanged; other kinds are untouched. |

## T15 (bugfix, report) — `hidden/csv-quoting.test.ts`

| Test | Verdict | Why |
|---|---|---|
| prefixes a category that starts with = with a single quote inside double quotes | IMPLIED | The prompt's own `=SUM(A1:A9)` example. |
| applies the same rule to categories that start with + or @ | IMPLIED | `+` and `@` are in the stated trigger set. |
| quotes an account name that starts with - but leaves negative numbers plain | IMPLIED | Both halves are stated (`-26499` stays `-26499`). |
| quotes an account name that starts with a tab | IMPLIED | Tab is in the stated trigger set. |
| quotes a text value that contains a carriage return | IMPLIED | Stated verbatim. |
| applies the rule to every text cell including the header row | IMPLIED | Stated verbatim. |
| doubles inner quotes and quotes once for a formula value that also contains commas or quotes | IMPLIED | The prompt's `=a,"b"` example; LF case follows the same rule. |
| neutralises a formula category in the categories csv printed by the cli | IMPLIED | The prompt's motivating `=HYPERLINK(...)` case. |
| [keeps] leaves plain, comma, quote and line-feed values and the row separator unchanged | IMPLIED | Prompt: other values and the `\n` separator unchanged; `x=y`, `a-b`, `e@mail`, `1+1` do not start with a trigger. |
| [keeps] renders the seeded monthly, categories and accounts csv byte-for-byte as before | IMPLIED | Prompt: outputs without such values stay byte-for-byte identical. |

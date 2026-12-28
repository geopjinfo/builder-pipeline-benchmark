# T18 hidden tests (hidden/report-jobs.test.ts)

| Test | Prompt sentence |
| --- | --- |
| rejects an invalid report request and queues nothing | "A bad body is a `validation_error` (400) and queues nothing." with the option rules of the first bullet |
| answers 202 with a queued report and reads the same status back | "answers 202 with `{ id, status: queued, kind, format, requestedAt }`" and the `GET /reports/:id` shape |
| answers 409 for the output of a report that is not finished | "Before that it answers 409 `conflict` with the message `Report <id> is not finished`." |
| stores one job of the report type in the shared database and does not start the queue | "one `JobQueue` with a `SqliteJobStore` on the application's database", "job type `report.render`", "exposes the queue as `app.jobs`", "`buildApp` does not start the queue" |
| renders the text report when the queue drains and serves it as text/plain | "`done` when it succeeded", "`finishedAt` is the job's finish time", "the format's content type", "the output equals what `npm run report` prints" |
| serves a json report as application/json with the report payload | same bullets, json format |
| serves a csv report as text/csv | same bullets, csv format with `limit` |
| applies the month range and the currency filter like the CLI | "the same queries over the same database, the same options" |
| renders every queued report in one drain, each with its own output | "Tests and callers that want the work done now call `app.jobs.drain()`" and the output route |
| includes entries created through the API in a report rendered later | "the same queries over the same database" |
| answers 404 for an unknown report and 400 for a malformed id on both routes | "An unknown report id is `not_found` (404) with the message `Report <id> not found`; an id that is not a UUID is a `validation_error`." |
| requires an API key on the three report routes | "The three routes need an API key like the other routes." |
| creates the report storage with a new migration | "a new table created by a new migration ... (the next version)" |

Base run: 13/13 fail.

Traps: three modules. The queue must be built on the API database with `SqliteJobStore` (its `CREATE TABLE IF NOT EXISTS` matches migration 4) and must not be started in `buildApp`, or `app.close()` in every test leaks a polling loop. The status comes from the job record, so the report row must keep the job id (the reference stores `job_id` on the `reports` row and uses a separate report id). `buildReport` in `src/report/cli.ts` needs a full `ReportOptions` object; the reference passes `{ ...options, db: 'api', help: false }`. The expected numbers in the tests come from `seedLedger` in `test/helpers.ts` (Checking balance 655450 over 6 entries; May 2024 has 4 entries, income 300000, expenses 131499).

Review response (19 Nov 2026): REVIEW-3 and REVIEW-4 both marked three tests WEAK. The prompt now names the table
(`reports`) and says the queue uses the application clock. The csv test trims the body before it counts lines, so a
body with or without the trailing newline passes.

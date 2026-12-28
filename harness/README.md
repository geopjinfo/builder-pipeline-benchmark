# Harness

Node 22, no dependencies. Every script reads and writes files under one batch folder, so a killed run resumes.

- `controller.mjs run <manifest> --out <batchDir> [--kit <dir>] [--only cells] [--no-judge]`: cells in manifest order, `liveRuns` at a time; worker, grader and judge per cell. `baseline` computes which tests pass on the bare test bed.
- `lib/worker.mjs`: fresh repo from the test bed, the arm's install script, `claude -p` with the caps and a settings pin, then the diff and `record.json`. `BENCH_AGENT_CMD` replaces the agent for dry runs.
- `lib/grader.mjs`: a fresh clone at the run's end state, visible tests restored from the setup commit, `npm ci`, typecheck, visible, hidden and regression suites, weak and flaky checks on added tests, scope against the reference, the kit's secret scan and artifact check. Writes `grader.json`.
- `lib/usage.mjs`: what one transcript says about a run: the `Track:` line from any orchestrator message (not only the last, GR1), timer waits (`ScheduleWakeup`, `CronCreate`, `Monitor` calls), and token usage by seat (the dispatching `Task`/`Agent` subagent type via `parent_tool_use_id`) priced at list rates per model (GR2). The worker writes `track`, `timerWaits`, `seats` and `costByModel` into `record.json`; `stats.mjs` backfills older records from their transcripts. `node --test harness/lib/usage.test.mjs`.
- `lib/judge.mjs`: one blind model call with `judge-prompt.md`; kit, spec-kit and Superpowers artefacts are stripped from the diff first. Writes `judge.json`.
- `stats.mjs <batchDir>`: per-arm means with 95% bootstrap intervals over tasks, pass^k, cost ratios by task kind, the planned tests, tracks and timer waits per arm, cost by model and by seat. Writes `stats.json`.
- `report.mjs <batchDir> --library <dir>`: run, arm, task and comparison reports (Markdown and one HTML page), the gaps file and the Library index. Numbers come from the records only; the protocol deviations come from the decision rows of `batches/<batch>.prereg.md` that record a deviation, a departure or a mid-run change (`lib/deviations.mjs`, `node --test harness/lib/deviations.test.mjs`).
- `stub-agent.mjs`: the dry-run agent (`BENCH_AGENT_CMD="node harness/stub-agent.mjs"`).

Environment: `BENCH_KIT_DIR` (the kit checkout for arm E and the hygiene checks), `BENCH_CLAUDE_BIN`, `BENCH_CLAUDE_CONFIG_DIR` (the account's config dir, never a key), `BENCH_AGENT_CMD`, `BENCH_NO_JUDGE`.

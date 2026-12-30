# Run record: batch public-04

Machine: George's Linux machine (16 GB RAM, two cells at a time). Started 29 Dec 2026 19:41Z, closed 30 Dec 2026
16:08Z. Screening pass only: arm B (plain Claude Code with the ten-line CLAUDE.md) at seed 0 over the frozen screen
order, in slices of 20, to draw the sample of tasks that plain Claude Code fails (D258). The stop rule was 25 failing
tasks or 200 screened (D259). No kit cells ran (see Reading).

| Item | Value |
|---|---|
| Harbor | 0.32.0 |
| Task tree | `SWE-bench_Pro-os` at `66f92766bba642462d4bbe5479e83f91f9211862`; the first 200 tasks of `batches/public-04.screen-order.txt` |
| Claude Code | 2.1.356, native bootstrap installer; the container's own version line is in each trial's `agent/claude-code.txt` |
| Agent class | `harness/harbor/builder_bench.py` at `586f20f`, arm B |
| Benchmark commit at launch | `defb44b` (the driver ran from the checkout; results committed after `011c917`) |
| Lane | the claude.ai subscription for every slice; `lane.txt` lists the lane decisions |
| Model | `claude-sonnet-5-5`; max 150 turns, 6 USD and 60 minutes per cell |

## Slices

Each slice is one Harbor job `B-s0-g<n>` of 20 tasks, then its regrade `B-s0-regrade-g<n>` (the authoritative
verdicts), then the screen pick. Times are UTC on 30 Dec 2026 unless given.

| Slice | Run | Regrade | Screened (total) | Failed in slice | Failing (total) | Spend (total) |
|---|---|---|---|---|---|---|
| 1 | 10:26 to 10:35 (resumed) | 10:35 to 10:40 | 20 | 0 | 0 | 2.02 USD |
| 2 | 10:49 to 11:04 | 11:04 to 11:09 | 40 | 1 | 1 | 4.11 USD |
| 3 | 11:17 to 11:31 | 11:31 to 11:37 | 60 | 3 | 4 | 6.22 USD |
| 4 | 11:44 to 12:18 | 12:18 to 12:26 | 80 | 0 | 4 | 9.19 USD |
| 5 | 12:34 to 12:51 | 12:51 to 12:58 | 100 | 2 | 6 | 11.41 USD |
| 6 | 13:07 to 13:39 | 13:39 to 13:46 | 120 | 1 | 7 | 14.12 USD |
| 7 | 13:55 to 14:15 | 14:15 to 14:21 | 140 | 0 | 7 | 16.39 USD |
| 8 | 14:30 to 14:51 | 14:51 to 14:58 | 160 | 1 | 8 | 18.74 USD |
| 9 | 15:06 to 15:26 | 15:26 to 15:31 | 180 | 1 | 9 | 20.80 USD |
| 10 | 15:39 to 16:01 | 16:01 to 16:08 | 200 | 0 | 9 | 23.12 USD |

## Log

- 29 Dec 19:41Z: the driver took the subscription lane for public-04 and started slice 1 at 19:50Z. The job exited
  at once (exit 1, zero cost, no trials); the batch then waited behind public-02 and codex-02.
- 30 Dec 04:13Z: lane decision, subscription. 04:23Z: slice 1 started again.
- 04:58Z: the machine went offline (reboot) with slice 1 in flight. Two cells had no result.
- 10:24Z: driver relaunched. 10:26Z: slice 1 resumed (`harbor job resume`); the two cut-off cells ran again.
- 10:26Z to 16:08Z: slices 1 to 10 ran back to back on the subscription lane. The screen pick after slice 10 reached
  the 200-task stop with 9 failing tasks.

## Reading

200 tasks screened, plain Claude Code resolved 191, 9 failed. The sample of 9 is frozen in
`batches/public-04.tasks.json` and `batches/public-04.task-ids.txt`. The rule needs at least 15 failing tasks for the
kit comparison (D259), so no kit cells ran and there is no verdict for PT39, PT40 or PT41. Spend on the screen: 23.12
USD. The comparison and stats files hold the screen summary only.

## Deviations from the runbook

- One outage. The machine rebooted at 04:58Z during slice 1. The driver does not restart on its own; it was
  relaunched at 10:24Z and resumed the job. The two trials without a result were removed before the resume and ran
  again from the start, so every cell in `jobs/` is a complete run.
- One false start. The first start of slice 1 on 29 Dec 19:50Z exited at once at zero cost; it left no trials.
- Execution order: slices of 20 over the frozen screen order, parts named `B-s0-g<n>`, as the prereg gives.
- `jobs/` holds each trial without `sessions/`, `*.jsonl`, `trajectory.json` and `agent/full.patch`.

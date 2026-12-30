# public-03: run record

Batch `public-03` (pre-registration `batches/public-03.prereg.md`, D253 to D257): the 31 HARD-51 tasks of SWE-Bench Pro V2 in
js, ts and python, the same two arms as `public-01`, run after `public-01` read saturated. Reproduce: see
`results/public-01/REPRODUCE.md`, section "public-03" (one record for both samples, D257).

| Item | Value |
|---|---|
| Machine | George's Linux machine, Docker 29.10.2, Harbor 0.32.0, two cells at a time |
| Agent class | `harness/harbor/builder_bench.py` at `3ae459b` |
| Kit | not installed: no kit cell ran (PT41 saturated) |
| Claude Code | 2.1.358 in the containers |
| Lane | the claude.ai subscription lane (see `lane.txt`); USD figures are list-price accounting, not a bill |
| Groups | 1: the 26 non-Proton tasks; 2: the 5 Proton web-client tasks (never ran) |

## Log

- 2026-12-29 07:36Z: the driver trimmed the public-01 images and pulled the 23 missing group-1 images (76 GB free before, 24 GB after).
- 08:09Z to 09:02Z: `B-s1-g1`, 26 tasks, 52 minutes: 22 resolved, 4 failed (one element-web, three openlibrary tasks), 0 infrastructure errors, 5.10 USD, mean 0.20 USD per task.
- 09:02Z: PT41 read on the 26 non-Proton tasks: 22 resolved, above the 21 of 31 ceiling. Saturated; the Proton group cannot change it, so no kit cell runs (D253).
- 09:02Z: regrade job `B-s1-regrade-g1` started (patch replay on pristine images); the machine went down at about 09:15Z with 21 of 26 cells graded and came back at 14:46Z. The driver was relaunched at 14:49Z and resumed the job; it finished 14:52Z. No verdict changed: 22 of 26 resolved by regrade.
- 14:52Z: batch closed. Spend over public-01 and public-03: 10.01 USD of the 150 USD stop.

## Deviations from the pre-registration

- PT41 was decided on 26 of the 31 tasks: a saturated reading on 26 cannot be undone by 5 more tasks, so the Proton tasks did not run.
- The regrade job was interrupted by a machine reboot and resumed with `harbor job resume`; the 21 cells graded before the reboot kept their verdicts.
- `jobs/` holds each trial without `sessions/`, `*.jsonl` and `agent/full.patch`, as in `public-01`.

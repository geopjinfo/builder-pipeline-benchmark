# Reproduce batch public-01

Status: RUN 2026-12-28 20:40Z to 2026-12-29 07:35Z on George's Linux machine. The `RUN` lines are filled in from the job folders under `jobs/`.

| Item | Value |
|---|---|
| Bed | SWE-Bench Pro V2, `github.com/scaleapi/SWE-bench_Pro-os` `v2/tasks` at commit `66f92766bba642462d4bbe5479e83f91f9211862` |
| Sample | `batches/public-01.tasks.json`: 30 tasks, seed 20261228, filters `js,ts,python` and at most 12 patch files; `node harness/public/draw.mjs --tasks <v2/tasks> --check` |
| Images | `ghcr.io/scaleapi/swe-bench_pro-v2:<instance_id>`, public; digests: not recorded. The images were removed between groups to fit the 98 GB Docker volume (see `RUN.md`), so `docker image inspect` could not run over the set afterwards; the tags are the instance ids in `batches/public-01.task-ids.txt` |
| Runner | Harbor 0.32.0, Docker, two cells at a time |
| Agent class | `harness/harbor/builder_bench.py` at this repository's commit `3ae459b` (the job folders from 20:40Z ran `653329e`; the two commits differ only in the Node tarball format, see `RUN.md`) |
| Kit | `geopjinfo/builder-pipeline` tag `v2.2.1` (commit `d758d4a9abf07599c69245deb560d2351836269e`, from `agent/kit-install.log`) |
| Claude Code | 2.1.358 (`claude_code_version` in each trial's `agent/claude-code.txt`) |
| Model | `claude-sonnet-5-5`; one repeat ran, the batch closed at the PT41 saturation rule |
| Commands | `batches/public-01.LAUNCH.md`, sections 3 to 6, verbatim |
| Credentials | the claude.ai subscription lane (`lane.txt`), exported in the shell; nothing in this repository |
| Reading | `node harness/public/summarize.mjs results/public-01` writes `stats.json` and `comparison.md` |

An outside run of the same commands should reproduce the plain arm's resolved count within the interval that
`stats.json` reports for it. Send the `comparison.md` of a replication as an issue on this repository; it is recorded
in the kit's EXPERIMENTS with the person's name and date (D241).

## public-03

The same commands on the HARD-51 sample: `batches/public-03.tasks.json` (31 tasks, filters `js,ts,python`, difficulty hard,
at most 12 patch files; `node harness/public/draw.mjs --tasks <v2/tasks> --hard --check`), the task ids in
`batches/public-03.task-ids.txt`, the same images, runner, agent class (`3ae459b`), Claude Code (2.1.358), model and lane
as above. Only the plain arm's first seed ran (26 of 31 tasks, the Proton group excluded by the saturation rule); the
reading is `node harness/public/summarize.mjs results/public-03`. Run record: `results/public-03/RUN.md`.

## public-02

The kit arms E and E-low at v2.3.0 (`--ak kit_ref=v2.3.0`, `--ak arm=E` or `--ak arm=E-low --ak arms_dir=arms/public-low`,
`--ak max_budget_usd=12 --agent-timeout-multiplier 1.8`) on the same 30 tasks, images, runner and model as above. Groups 1
and 2 ran with the agent class at `7a24a3b`, group 3 at `586f20f`; group 1 on the subscription lane, groups 2 and 3 on an
API-credit lane through a local gateway (`--ak config=<settings with modelOverrides>`, `--api-key-name ANTHROPIC_AUTH_TOKEN`,
`ANTHROPIC_BASE_URL` set, `--allow-agent-host <gateway address>`). The reading is `node harness/public/summarize.mjs
results/public-02`. Run record: `results/public-02/RUN.md`.

# builder-benchmark

A controlled benchmark that compares coding-agent setups on the same tasks, the same model and the same harness.
The plan, requirement ids (REQ-1901 to REQ-1936) and decisions (D107 to D128) are in the project document
"Benchmark evidence plan". This repository holds the harness, the test bed and the task definitions.
Results and reports live in the project Library under `benchmark/`, never here.

Public copy

This repository is a public copy of the private working repository, taken on 30 Dec 2026 from its main branch (commit ec124c7) as one commit on top of the 28 Dec copy. Local home paths and the machine name in the recorded transcripts are replaced by /home/user and linux-machine. Results under `results/`: eighth-01, ninth-01, codex-02 (the kit on Codex against bare Codex) and the four public batches public-01 to public-04 on SWE-Bench Pro V2 (`batches/public-0X.prereg.md` for each pre-registration). Licence: MIT (see LICENSE).

Layout

- `harness/` the controller, run worker, grader, statistics and report scripts (Node, no dependencies)
- `testbed/ledger-api/` the sample project every arm works on
- `tasks/` one folder per task: `prompt.md`, `hidden/` tests, `reference.patch`, `scope.json`
- `arms/` one install script per arm
- `batches/` one manifest per batch

## The public bed (batch public-01)

The kit's own beds saturated (plain Claude Code 48 of 50 on the third bed), so batch public-01 runs the kit against
plain Claude Code on 30 tasks of SWE-Bench Pro V2, a public bed with public images and a public grader. The path
is separate from the controller:

| File | Role |
|---|---|
| `harness/public/draw.mjs` | the seeded draw of the sample; `--check` proves `batches/public-01.tasks.json` reproduces |
| `harness/harbor/builder_bench.py` | the Harbor agent class for both arms (`--ak arm=B` writes the repository's CLAUDE.md; `--ak arm=E` installs the kit at `v2.2.1`); writes `model.patch` for the regrade and `full.patch` for the kit's readings |
| `arms/public/<slug>/` | one `CLAUDE.md` (arm B) and one `PIPELINE_PROFILE.md` (arm E) per repository |
| `harness/public/summarize.mjs` | reads the Harbor jobs and writes `stats.json` and `comparison.md` with the pre-registered tests PT39 to PT41 and the D240 outcome wording |
| `batches/public-01.prereg.md`, `.manifest.json`, `.LAUNCH.md` | the decisions, the record, the commands |

Tests: `node --test harness/public/summarize.test.mjs`.

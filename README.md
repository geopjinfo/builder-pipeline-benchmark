# builder-benchmark

A controlled benchmark that compares coding-agent setups on the same tasks, the same model and the same harness.
The plan, requirement ids (REQ-1901 to REQ-1936) and decisions (D107 to D128) are in the project document
"Benchmark evidence plan". This repository holds the harness, the test bed and the task definitions.
Results and reports live in the project Library under `benchmark/`, never here.

Public copy

This repository is a public copy of the private working repository, taken on 28 Dec 2026 from its main branch (commit b9771e4) as one commit. Local home paths in the recorded transcripts are replaced by /home/user. Results of the batches eighth-01 and ninth-01 are under `results/`; every other report is in the project Library. Licence: MIT (see LICENSE).

Layout

- `harness/` the controller, run worker, grader, statistics and report scripts (Node, no dependencies)
- `testbed/ledger-api/` the sample project every arm works on
- `tasks/` one folder per task: `prompt.md`, `hidden/` tests, `reference.patch`, `scope.json`
- `arms/` one install script per arm
- `batches/` one manifest per batch

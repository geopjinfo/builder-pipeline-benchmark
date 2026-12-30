# Run record: batch codex-02

Machine: George's Linux machine, two live runs. Live run 29 Dec 2026 20:05Z to 30 Dec 04:13Z, started by the
unattended driver after public-02. Kit v2.3.0 (`ea719e5`), Codex CLI 0.167.0, served model gpt-6.3-astra in every run,
the ChatGPT plan account (no API key), 10 tasks, seeds 1 to 5, arms A (bare Codex) and E (the kit's controller path).

## Log

- 18:36Z (29 Dec): stub dry run (`harness/stub-codex.mjs`, no judge) started by the driver; it graded 90 of 100 cells and then failed at 19:41Z with ENOSPC: the work volume had run out of inodes (each dry-run workspace keeps a full node_modules). The live run could not create its folder and the driver moved on. The dry-run workspaces were removed (12 GB, about 4.9 million inodes); the dry-run folder stays as a marker so the driver does not repeat the step.
- 19:55Z: a relaunch without the marker started the dry run again; stopped after two stub cells at zero cost, marker set.
- 20:05Z: live run started (`--wait-window --prune`). Arm A finished 22:48Z: solved 0.80 over 10 tasks, bed validity PT4 "hard enough", so the controller went on to arm E. Arm E finished 04:13Z (30 Dec): 50 of 50 solved. No usage-window pauses, no controller errors, no INCOMPLETE runs.
- 04:13Z: `stats.mjs` and `report.mjs` ran; the files under `results/codex-02` are copies of `work/codex-02` without the agent repositories.

## Reading

PT1 E minus A solved rate 0.200 [0.040, 0.380], E higher. PT43 solved-count gap over 50 cells +10 (keep at least 0), met.
PT44 turns ratio E over A 1.18 (keep at most 1.3), met. PT45 tokens ratio 1.39 (keep at most 1.5), met. Cost is
unmeasured on the plan account (no per-token bill); tokens per run are the cost proxy, as pre-registered.

## Deviations from the pre-registration

- Execution: the dry run failed on disk inodes and was not repeated in full (90 of 100 stub cells had passed). The live run is the pre-registered one, unchanged.
- The model id in the manifest is the launch placeholder; the served model (gpt-6.3-astra) is recorded in every `record.json` and read by the report's drift check.

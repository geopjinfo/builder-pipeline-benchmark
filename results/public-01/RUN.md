# Run record: batch public-01

Machine: George's Linux machine (16 GB RAM, two cells at a time). Started 28 Dec 2026 19:35Z.

| Item | Value |
|---|---|
| Harbor | 0.32.0 (`uv tool install 'harbor>=0.31'`) |
| Docker | 29.10.2, build 57d3ebd (Ubuntu 26.10) |
| Free disk at start | 183 GB on `/`, 85 GB on the Docker volume `/var/lib/docker` |
| Task tree | `SWE-bench_Pro-os` at `66f92766bba642462d4bbe5479e83f91f9211862`; `draw.mjs --check` reproduces the 30 tasks |
| Agent class | `harness/harbor/builder_bench.py` at `662d91a` |
| Lane | the claude.ai subscription lane (see `lane.txt`) |

## Log

- 19:35Z: tools installed, bed cloned, sample check passed, image pulls started (two at a time).
- 19:55Z: the three Proton web-client images are 14 to 16 GB each (the runbook assumed 2 to 6 GB); 22 images filled the 98 GB Docker volume to 97 percent. Pulls stopped, the Proton images removed, pulls of the remaining six resumed. Plan: run the 27 non-Proton tasks of every job first, then free image space and run the 3 Proton tasks of every job, merging the trial folders under the job name. The sample is unchanged; only the execution order differs.
- 20:21Z to 20:31Z: dry run (jobs `dry-B`, `dry-E`: NodeBB 1ea9481a and qutebrowser 1943fa07). Three cells resolved in 1.5 to 2.5 minutes at 0.09 to 0.14 USD; Claude Code 2.1.358 in the container, OAuth lane. The kit-arm NodeBB cell failed with `AgentSetupTimeoutError` at 360 s: the install's `chown -R` over the repository copied up the 50,271 files of `node_modules` on overlayfs and took 359 s on its own. Fix in `harness/harbor/builder_bench.py`: own only the files and folders the install created. Re-run as job `dry-E2`.
- 20:40Z: batch started in repository groups. B-s1 on group 1 (qutebrowser 9, ansible 6) finished 20:51Z: 15 of 15 resolved, 1.64 USD. PT41 (plain arm at most 21 of 30 at seed 1) is therefore likely to read saturated; the batch order was put back to the pre-registered one: E-s1 on group 1 (already running) finishes, then B-s1 on group 2 (12 tasks) before any further kit cell. Agent-class and summarize fixes pushed on feature/public-bed (653329e, f9a3dfb).
- 21:00Z: E-s1 on group 1 finished (9 min 20 s): 13 of 14 graded cells resolved, 1.51 USD; one ansible cell (ecea15c5) failed its tests at 0.32 USD; one ansible cell (34db57a4) hit `NetworkConnectionError` in the install: the ansible images have no `xz`, so the Node tarball could not be unpacked. Fix: gzip tarball (3ae459b). That cell is re-run as part `E-s1-g1r` (an install error, not an agent result). Reading so far on 14 paired tasks: PT39 mean -0.071 [-0.214, 0.000], PT40 cost ratio 0.98.
- 06:44Z (29 Dec): B-s1 on group 2 (NodeBB 4, openlibrary 4, element-web 3, tutanota 1) started, finished 07:12Z: 9 of 12 resolved, 1.63 USD. The misses are one element-web and two openlibrary tasks.
- 07:12Z: PT41 read on the 27 non-Proton tasks: the plain arm resolved 24 of 27 at seed 1, above the 21 of 30 ceiling, so the bed reads saturated and the 3 Proton tasks were not needed to decide it (pre-registered rule: stop before any further kit cell). The batch closed with the regrades of the cells that ran.
- 07:13Z to 07:35Z: the errored kit cell (ansible 34db57a4) re-ran under the gzip fix as part `E-s1-g1-r` and resolved (0.12 USD). Regrades (`patch_replay`, `-regrade` parts): one B cell flipped to resolved (25 of 27), the E arm reads 14 of 15 resolved. Totals: B 3.27 USD, E 1.63 USD. `stats.json` and `comparison.md` carry the regrade verdicts.

## Deviations from the runbook

- Execution order: tasks ran in repository groups (disk), not as one 30-task job per cell; the parts are `<job>-g<group>`, and `B-s1-g1` holds the group-1 cells that ran before the split. The sample and the per-task reading are unchanged.
- One re-run of one infrastructure-errored cell (`E-s1-g1-r`, install error, no agent result in the source cell).
- PT41 was decided on 27 of the 30 tasks: a saturated reading on 27 cannot be undone by 3 more tasks, so the Proton tasks did not run.
- `jobs/` holds each trial without `sessions/`, `*.jsonl` and `agent/full.patch` (the 2 MB install diff of the kit arm; `model.patch` and `installed-files.txt` are kept).
- The lane is the claude.ai subscription; the USD figures are Claude Code's list-price accounting, not a bill.

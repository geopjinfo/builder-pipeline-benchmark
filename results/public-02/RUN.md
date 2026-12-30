# Run record: batch public-02

Machine: George's Linux machine (16 GB RAM, two cells at a time). Started 29 Dec 2026 15:40Z. Arms E (kit at v2.3.0,
default auditors) and E-low (kit at v2.3.0 with the low-tier auditor key) on the public-01 sample, seed 1.

| Item | Value |
|---|---|
| Harbor | 0.32.0 |
| Task tree | `SWE-bench_Pro-os` at `66f92766bba642462d4bbe5479e83f91f9211862`; the 30 tasks of `batches/public-01.tasks.json` |
| Kit | v2.3.0 (`928137085718fcbfa95a7b38f171a7e565996ec3`) |
| Claude Code | see the agent logs under jobs/ in the container, native bootstrap installer |
| Agent class | `harness/harbor/builder_bench.py` at `7a24a3b` for groups 1 and 2, at `586f20f` for group 3 (see deviations) |
| Lanes | group 1 on the claude.ai subscription, groups 2 and 3 on claude-gw (API credits through the local gateway); `lane.txt` lists every lane decision |

## Log

- 15:40Z: group 1 (qutebrowser 9, ansible 6) on the subscription lane: E 14 of 15 resolved, 1.55 USD; E-low 14 of 15, 1.55 USD (the totals agree by chance; the per-task costs differ). Regrades followed.
- 15:40Z to 16:19Z: the credit lane. George asked for it at 07:33Z. The gateway binds to the loopback address, so a forwarder on the Docker bridge address carries the trial containers' calls to it; the host firewall dropped that traffic from Harbor's per-trial networks until a rule for the Docker range was added. Each driver start runs one kit cell of the first task as a check (`public-02-dry/gw-check`) and falls back to the subscription when it fails; the first attempts failed for the firewall, and one attempt counted a connection-error cell as a pass (fixed in the driver before any job ran on it).
- 16:19Z: E-s1 on group 2 had been started on the subscription lane and cut off after two minutes by a restart. Resumed on claude-gw, it kept its original egress allowlist (api.anthropic.com), so 10 of 12 cells failed at zero cost on dropped connections. Set aside (not in `jobs/`), the driver now starts afresh any unfinished job whose lane changed, and the job ran again from the start.
- 16:45Z to 17:16Z: group 2 (NodeBB 4, openlibrary 4, element-web 3, tutanota 1) on claude-gw: E 10 of 12, 3.69 USD; E-low 9 of 12, 3.63 USD. Regrades followed.
- 17:24Z to 18:11Z: group 3 (Proton web clients, 3 tasks) errored in the install, twice, at zero cost: the images are Alpine with Node 16, the agent class installed a glibc Node tarball (631fbb5: musl build, and an image's own Node is kept for its tests), then the kit's install steps found the image's Node 16 on root's PATH (586f20f: the kit's Node first). The failed jobs were removed and the group ran again.
- 18:16Z to 18:36Z: group 3 on claude-gw: E 2 of 3, 0.84 USD; E-low 2 of 3, 1.07 USD. Regrades followed; the batch closed at 18:36Z.

## Reading

E resolved 27 of 30 (6.09 USD), E-low 26 of 30 (6.26 USD), no errored cells, all verdicts from the regrades.
PT39 (E-low minus E, resolved per task, paired): mean -0.033 [-0.100, 0.000], no evidence. PT40 (E-low over E cost on
the same tasks, keep at most 0.87): 1.03 [0.93, 1.16], missed. Outcome (D246): the low-tier key stays off.

## Deviations from the runbook

- Two lanes. Group 1 ran on the subscription, groups 2 and 3 on claude-gw. Both arms of every task ran on the same lane, so the paired readings (PT39, PT40) compare like with like; the per-task USD figures of group 1 are Claude Code's list-price accounting, those of groups 2 and 3 the gateway's accounting at list price.
- Execution order: repository groups (disk), parts named `<job>-g<group>`, as in public-01.
- One job set aside after a lane change (E-s1 on group 2, see the log); its replacement is the `E-s1-g2` in `jobs/`.
- Agent class: groups 1 and 2 ran at `7a24a3b`; group 3 at `586f20f`, which changes only the Node install on images that have an older Node of their own (the Proton images). For every other image the two revisions install the same Node in the same place.
- `jobs/` holds each trial without `sessions/`, `*.jsonl` and `agent/full.patch`.
- PT42 (weak assertions) was not read. D246 planned a by-hand read of each `agent/full.patch` through `harness/lib/grader.mjs`; that grader runs an arm's added tests at the base commit inside the kit's own Node beds, and this bed's repositories need their task images for any test run. `full.patch` was not kept in `jobs/`. The outcome does not depend on it: PT40 missed on its own.

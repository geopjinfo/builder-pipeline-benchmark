# event-channel-01: the kit's event channel on one real orchestrator run

This record is the use reading of the kit's EXPERIMENTS §32 (`features.eventBus`). It is not a benchmark batch.
A Harbor cell never runs `orch`, so a public-bed batch with the key on writes zero events. The reading comes
from one real `orch` run instead.

## Setup

- Kit: `builder-pipeline` 61eec64 (the channel, store and claim code of 2.4.0), installed with `unpack --tool
  claude-code --no-experimental` on the polyglot testbed (a throwaway project of small Python exercises with
  `./gate.sh <exercise>` as its test).
- Profile: `eventBus` experimental-on, `lockEvents: "all"`, `seatEvents: true`; one preflight check (`pytest`);
  account `gw`, George's own gateway on the Linux machine, `maxTurns` 120, `timeoutMinutes` 45.
- Machine: the Linux ThinkPad. Headless workers: Claude Code with the gateway's Sonnet route.
- Run `eb-01`: two lanes, l1 = T5 pig-latin, l2 = T6 robot-name, parallel, approved under George's standing OK of
  30 December 2026 20:05 UTC; the lane launch was approved on 31 December 03:35 UTC ("launch the lanes with the
  allow list").

## Procedure

1. `orch preflight`, `split`, `init`, `approve`, `claim` for both lanes.
2. Write one lock file into the store with a dead pid (`accounts-readiness.lock`, pid 4194297), then run `orch
   status`. The fault for the takeover bar.
3. `gate-launch` and launch both workers; `orch watch` until each result file appears.
4. `notice`, `enqueue`, `merge --slot-ok --gates ./gate.sh` for each lane; the fast-forward printed by `merge` was
   run as printed.
5. Lane l2 stopped at the dry merge on `tasks/polyglot-testbed.md` (both lanes mark their row DONE). Main was
   merged into the lane branch in its own worktree, the two rows kept, and the lane re-noticed, enqueued and
   merged.
6. `orch events --json`, `orch claims`, `orch release-stale`, `orch locks` for the close-out.

## Readings

| Reading | Value |
|---|---|
| Lanes solved and merged | 2 of 2; the gate on main prints PASS for all six exercises |
| Worker cost | l1 0.90 USD, 28 turns, 89 s; l2 1.25 USD, 22 turns, 96 s |
| Events in the day files | 87: 82 `lock.acquire`, 2 `claim.acquire`, 2 `claim.release`, 1 `lock.takeover` |
| `corrupt`, `unrecognised`, `dropped` | 0, 0, 0 |
| Writer processes | 66 |
| Longest lock wait | 1 ms |
| Takeovers and their lines | 1 and 1 (`accounts-readiness.lock`, dead pid, 108 ms old) |
| Stale claims | 0 occurred; `release-stale` found none |
| Lock files read by hand | none; `orch locks` and `orch events` only |
| Day-file lines that parse and end in LF | 87 of 87 |

The two free bars of §32 were read on the same kit commit: the fault bed 20 of 20 on Linux and, after the AC-2093a
age tolerance fix, 20 of 20 on a Windows 11 laptop (18 of 20 before it); `withLock` overhead p95 0.018 ms key off,
0.019 ms faults, 0.061 ms all (`overhead.mjs`, 200 calls after 20 warm-ups, three passes).

## Deviations

- Three launch attempts. The first two cost nothing: the lane command named no model and the gateway refused the
  default, then the gateway refused the vendor model name. The third used the gateway's own model name and the
  tool allow list on the launch line.
- The lane worktrees were not trusted projects, so the project's `permissions.allow` list was ignored and the
  allow list went on the launch line instead.
- The first launch's `orch watch` processes marked both lanes STALLED after 50 minutes; `notice` returned them to
  DONE when the result files appeared.

## Files

- `events/`: the two day files of the channel.
- `run/`: the run's own log, final state, plan, lanes, both result files and the l2 heads-up.
- `overhead.mjs`: the overhead probe.

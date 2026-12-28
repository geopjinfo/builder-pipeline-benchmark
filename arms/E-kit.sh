#!/usr/bin/env bash
# Arm E: builder-pipeline at the pinned version, defaults only, no experimental feature.
# The kit's documented first step fills PIPELINE_PROFILE.md once per project (DISCOVERY.md). That step runs once
# per batch, on the bare test bed, and its result is copied here so every run starts as an adopted project does.
# Its cost is recorded in the manifest as adoption cost, not in a run.
set -e
REPO="$1"; KIT="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$REPO"
if [ -n "$KIT" ] && [ -f "$KIT/cli.js" ]; then
  node "$KIT/cli.js" unpack --tool claude-code --no-experimental
else
  # 2.1.0 is not published on npm; the release lives at the GitHub tag (README: npx github:geopjinfo/builder-pipeline#<tag>)
  npx --yes github:geopjinfo/builder-pipeline#v2.1.0 unpack --tool claude-code --no-experimental
fi
# BENCH_E_PROFILE names the profile folder under arms/ (default E-profile; E-kit-opus.sh sets E-profile-opus).
PROFILE="${BENCH_E_PROFILE:-E-profile}"
if [ -f "$HERE/$PROFILE/PIPELINE_PROFILE.md" ]; then
  cp "$HERE/$PROFILE/PIPELINE_PROFILE.md" "$REPO/PIPELINE_PROFILE.md"
else
  echo "warning: arms/$PROFILE/PIPELINE_PROFILE.md missing; the profile keeps its template placeholders" >&2
fi
# Seat model parity (kit REQ-2021, pipeline-cost-3, commit 84e3480 and later): the install reads the profile's
# models section, and seat-models checks every installed agent's model line against it, extras agents included
# (3417613 missed repo-auditor; checked on 20 Nov 2026 against 84e3480 and 2b3887a, the third-01 pin: 12 agents in step). The profile lands after
# unpack here, so --write aligns the agents to it; the second call must exit 0 and is the parity proof for PT9.
# An older kit has no script and keeps its tier defaults (the full-01 and hard-01 state).
if [ -n "$KIT" ] && [ -f "$KIT/scripts/seat-models.mjs" ]; then
  node "$KIT/scripts/seat-models.mjs" --write
  node "$KIT/scripts/seat-models.mjs"
fi
# The prefix reading (kit REQ-2040, fourth-01): what a session loads before its first word, in install.log.
if [ -n "$KIT" ] && [ -f "$KIT/scripts/prefix-check.mjs" ]; then
  node "$KIT/scripts/prefix-check.mjs"
fi

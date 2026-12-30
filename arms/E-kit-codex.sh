#!/usr/bin/env bash
# Arm E on Codex CLI (D162, codex-02 D249): builder-pipeline at the pinned version, installed for Codex (`--tool codex`: AGENTS.md,
# .codex/agents, .agents/skills), defaults only, no experimental feature. The profile step is the same as E-kit.sh.
# The seat-models check (REQ-2021) covers Claude Code agents only; on Codex the kit's model mapping is empty and the
# agents run on the lane's configured model, so parity with arm A is by construction and the check is not run.
set -e
REPO="$1"; KIT="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$REPO"
if [ -n "$KIT" ] && [ -f "$KIT/cli.js" ]; then
  node "$KIT/cli.js" unpack --tool codex --no-experimental
else
  npx --yes github:geopjinfo/builder-pipeline#v2.3.0 unpack --tool codex --no-experimental
fi
PROFILE="${BENCH_E_PROFILE:-E-profile}"
if [ -f "$HERE/$PROFILE/PIPELINE_PROFILE.md" ]; then
  cp "$HERE/$PROFILE/PIPELINE_PROFILE.md" "$REPO/PIPELINE_PROFILE.md"
else
  echo "warning: arms/$PROFILE/PIPELINE_PROFILE.md missing; the profile keeps its template placeholders" >&2
fi

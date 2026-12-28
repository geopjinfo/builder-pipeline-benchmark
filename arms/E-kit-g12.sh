#!/usr/bin/env bash
# Arm E for batch g12-after-E: builder-pipeline at the G1/G2 commit (feature/pipeline-cost 0e09b2f) with the two
# experimental features mediumTrack (G1) and soloTrack (G2) switched on. Everything else is arms/E-kit.sh: the
# profile is the full-01 discovery result (arms/E-profile) with the two keys set to experimental-on.
set -e
REPO="$1"; KIT="$2"
cd "$REPO"
if [ -z "$KIT" ] || [ ! -f "$KIT/cli.js" ]; then
  echo "error: g12-after-E needs --kit <builder-pipeline checkout at the G1/G2 commit>" >&2
  exit 2
fi
node "$KIT/cli.js" unpack --tool claude-code --experimental
HERE="$(cd "$(dirname "$0")" && pwd)"
cp "$HERE/E-profile-g12/PIPELINE_PROFILE.md" "$REPO/PIPELINE_PROFILE.md"

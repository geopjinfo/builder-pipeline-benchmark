#!/usr/bin/env bash
# Arm E-lean (fourth-01): the kit installed with --lean (kit REQ-2041, REQ-2042): the pipeline tool group and a
# pointer block of at most 12 lines in place of the full one, no experimental file. Same profile as arm E
# (arms/E-profile). The kit's prefix-check line in install.log is the arm's prefix reading (REQ-2040).
set -e
REPO="$1"; KIT="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$REPO"
if [ -z "$KIT" ] || [ ! -f "$KIT/cli.js" ]; then
  echo "error: arm E-lean needs --kit <builder-pipeline checkout at the fourth-01 pin>" >&2
  exit 2
fi
node "$KIT/cli.js" unpack --tool claude-code --lean --no-experimental
cp "$HERE/E-profile/PIPELINE_PROFILE.md" "$REPO/PIPELINE_PROFILE.md"
node "$KIT/scripts/seat-models.mjs" --write
node "$KIT/scripts/seat-models.mjs"
node "$KIT/scripts/prefix-check.mjs"

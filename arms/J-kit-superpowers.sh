#!/usr/bin/env bash
# Arm J: the builder-pipeline kit (arm E, unchanged) plus the project-local Superpowers skills (arm D, unchanged).
# Both scripts are run as they are so this arm is exactly E + D: E writes the kit's CLAUDE.md, skills, agents and
# hooks and copies the adopted PIPELINE_PROFILE.md; D then copies the Superpowers skills into .claude/skills/ and
# appends its section to the CLAUDE.md that E wrote (D appends behind a marker, never overwrites).
# The only ARM_VERSION line printed last is this arm's; E prints none and D's is consumed here.
set -e
REPO="$1"; KIT="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
bash "$HERE/E-kit.sh" "$REPO" "$KIT"
D_VERSION="$(bash "$HERE/D-superpowers.sh" "$REPO" | sed -n 's/^ARM_VERSION=//p')"
test -d "$REPO/.claude/skills/build-module-pipeline" && test -d "$REPO/.claude/skills/brainstorming"
echo "ARM_VERSION=builder-pipeline@v2.1.0+${D_VERSION}"

#!/usr/bin/env bash
# Arm E+: the kit as in arm E, with the seats on claude-opus-5-5 (model parity arm, third bed D154, PT9).
# The only difference to arms/E-kit.sh is the profile: arms/E-profile-opus/PIPELINE_PROFILE.md declares
# claude-opus-5-5 for the strong and mid tiers; the manifest gives the arm's session the same model.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
BENCH_E_PROFILE=E-profile-opus exec bash "$HERE/E-kit.sh" "$@"

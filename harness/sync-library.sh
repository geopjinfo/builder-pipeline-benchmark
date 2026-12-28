#!/usr/bin/env bash
# Kept for the README; the work is in sync-library.mjs (no rsync dependency).
exec node "$(dirname "$0")/sync-library.mjs" "$@"

#!/usr/bin/env bash
# Advance dev pipeline node (sole writer for aiko.pipeline.node/history).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
exec node "$ROOT/scripts/pipeline/pipeline.mjs" advance "$@"

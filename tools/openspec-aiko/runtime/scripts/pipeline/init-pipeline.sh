#!/usr/bin/env bash
# Initialize aiko.pipeline on a dev change (node=dor).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
exec node "$ROOT/scripts/pipeline/pipeline.mjs" init "$@"

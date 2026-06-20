#!/usr/bin/env bash
# Check pipeline.node meets minimum required node (CI / MR gate).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
exec node "$ROOT/scripts/pipeline/pipeline.mjs" check "$@"

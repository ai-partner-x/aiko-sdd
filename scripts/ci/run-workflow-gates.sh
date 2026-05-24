#!/usr/bin/env bash
# 通用 CI workflow gates：按 diff + config 自动规划，不 per-feature 写 GitLab job。
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
chmod +x scripts/bootstrap-openspec.sh scripts/aiko-merge-gate.sh
./scripts/bootstrap-openspec.sh
exec node "$ROOT/scripts/ci/run-workflow-gates.mjs" "$@"

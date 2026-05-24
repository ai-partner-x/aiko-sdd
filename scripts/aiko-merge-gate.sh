#!/usr/bin/env bash
# Enforce merge-edge gates from openspec/config.yaml#aiko.gitPaths.
#
# Usage:
#   ./scripts/aiko-merge-gate.sh --merge feature→main --change store-admin
#   ./scripts/aiko-merge-gate.sh --gates validate,ci-e2e --demo payment-demo
#
# CI (store-admin MR):
#   AIKO_DRY_RUN_ARCHIVE=1 ./scripts/aiko-merge-gate.sh --merge feature→main --change store-admin
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
export AIKO_DRY_RUN_ARCHIVE="${AIKO_DRY_RUN_ARCHIVE:-1}"
"${ROOT}/scripts/bootstrap-openspec.sh" >/dev/null
exec node "$ROOT/scripts/lib/workflow-gate-runner.mjs" "$@"

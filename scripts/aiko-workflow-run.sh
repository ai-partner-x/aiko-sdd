#!/usr/bin/env bash
# Run workflow profile gates (P2: aiko workflow run <profile>).
#
# Usage:
#   ./scripts/aiko-workflow-run.sh --profile new-feature-s --change store-admin
#   ./scripts/aiko-workflow-run.sh --profile defect-xs --change my-fix
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if ! echo "$*" | grep -q -- '--profile'; then
  echo "用法: $0 --profile <name> [--change <dev-change>] [--group <group>]" >&2
  exit 2
fi

"${ROOT}/scripts/bootstrap-openspec.sh" >/dev/null
exec node "$ROOT/scripts/lib/workflow-gate-runner.mjs" "$@"

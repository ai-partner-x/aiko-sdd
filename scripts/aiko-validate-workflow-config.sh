#!/usr/bin/env bash
# Validate openspec/config.yaml workflowProfiles + gitPaths + entitySchema catalog.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if ! command -v node >/dev/null 2>&1; then
  echo "aiko-validate-workflow-config: node required" >&2
  exit 2
fi

exec node "${ROOT}/scripts/lib/validate-workflow-config.mjs"

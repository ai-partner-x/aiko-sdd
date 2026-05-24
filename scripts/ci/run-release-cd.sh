#!/usr/bin/env bash
# 通用 CD：main / tag 发布（release gates + 产物 + 可选 npm publish / archive）
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
chmod +x scripts/bootstrap-openspec.sh scripts/aiko-merge-gate.sh
./scripts/bootstrap-openspec.sh
exec node "$ROOT/scripts/ci/run-release-cd.mjs" "$@"

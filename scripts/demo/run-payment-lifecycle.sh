#!/usr/bin/env bash
# Demo: feature → develop → release → main → group archive (payment group)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
OPS="$ROOT/tools/openspec-aiko/bin/openspec.js"

echo "[lifecycle] DoR validate"
./scripts/aiko-validate.sh
node "$OPS" bundle resolve payment

echo "[lifecycle] E2E"
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD="${PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:-1}" ./scripts/ci/payment-demo-e2e.sh

echo "[lifecycle] group archive"
node "$OPS" archive --group payment -y --skip-review

echo "[lifecycle] post-archive validate"
./scripts/aiko-validate.sh
node "$OPS" list

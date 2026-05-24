#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DEMO="$ROOT/examples/e2e-mall-flow-demo"

cd "$DEMO"
mkdir -p artifacts/screenshots
export PYTHONPATH="$DEMO"

if [[ -n "${GITLAB_CI:-}${GITHUB_ACTIONS:-}" ]]; then
  export E2E_MALL_FLOW_DEMO_PYTHON="python3"
  python3 -m pip install -q -r requirements-dev.txt --break-system-packages 2>/dev/null \
    || python3 -m pip install -q -r requirements-dev.txt
  PY="python3"
else
  python3 -m venv .venv
  .venv/bin/pip install -q -r requirements-dev.txt
  PY=".venv/bin/python3"
  export E2E_MALL_FLOW_DEMO_PYTHON="$DEMO/.venv/bin/python3"
fi

echo "[e2e-mall-flow-demo-e2e] §2 capability + §4.1 API E2E"
"$PY" -m pytest tests/test_shop_checkout_service.py tests/e2e/api/ \
  --junitxml=artifacts/pytest-junit.xml \
  2>&1 | tee artifacts/pytest-result.txt

if [[ -f package-lock.json ]]; then npm ci --silent; else npm install --silent; fi
if [[ "${PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:-}" != "1" ]]; then
  npx playwright install chromium
fi

echo "[e2e-mall-flow-demo-e2e] §4.2 Browser E2E"
npm run test:e2e:mall 2>&1 | tee artifacts/playwright-result.txt

echo "[e2e-mall-flow-demo-e2e] OK"

#!/usr/bin/env bash
# Demo E2E gate 模板 — init 时复制为 scripts/ci/<demo>-e2e.sh 并注册到 openspec/config.yaml#aiko.demos
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DEMO="$ROOT/examples/__DEMO_NAME__"

cd "$DEMO"
mkdir -p artifacts/screenshots
export PYTHONPATH="$DEMO"

if [[ -n "${GITLAB_CI:-}${GITHUB_ACTIONS:-}" ]]; then
  export __DEMO_ENV_PYTHON__="python3"
  python3 -m pip install -q -r requirements-dev.txt --break-system-packages 2>/dev/null \
    || python3 -m pip install -q -r requirements-dev.txt
  PY="python3"
else
  python3 -m venv .venv
  .venv/bin/pip install -q -r requirements-dev.txt
  PY=".venv/bin/python3"
  export __DEMO_ENV_PYTHON__="$DEMO/.venv/bin/python3"
fi

echo "[__DEMO_NAME__-e2e] §2 capability + §4.1 API E2E"
"$PY" -m pytest tests/ \
  --junitxml=artifacts/pytest-junit.xml \
  2>&1 | tee artifacts/pytest-result.txt

if [[ -f package-lock.json ]]; then npm ci --silent; else npm install --silent; fi
if [[ "${PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:-}" != "1" && -f package.json ]] \
  && node -e "process.exit(require('./package.json').scripts?.['test:e2e']?0:1)" 2>/dev/null; then
  npx playwright install chromium
  echo "[__DEMO_NAME__-e2e] §4.2 Browser E2E"
  npm run test:e2e 2>&1 | tee artifacts/playwright-result.txt
fi

echo "[__DEMO_NAME__-e2e] OK"

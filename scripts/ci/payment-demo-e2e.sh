#!/usr/bin/env bash
# Run payment-demo capability + PD acceptance E2E (API + Browser).
# Used locally and in GitLab CI. Writes artifacts/ + JUnit for GitLab Test Reports.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DEMO="$ROOT/examples/payment-demo"

cd "$DEMO"
mkdir -p artifacts/screenshots

echo "[payment-demo-e2e] Python deps"
python3 -m venv .venv
.venv/bin/pip install -q -r requirements-dev.txt

export PYTHONPATH="$DEMO"
# GitLab / GitHub Actions 会自动注入 CI=true；本地勿强制，以便 reuseExistingServer

echo "[payment-demo-e2e] §2 capability + §4.1 API E2E"
.venv/bin/pytest tests/test_payment_service.py tests/e2e/api/ \
  --junitxml=artifacts/pytest-junit.xml \
  2>&1 | tee artifacts/pytest-result.txt

echo "[payment-demo-e2e] Node deps"
if [[ -f package-lock.json ]]; then
  npm ci --silent
else
  npm install --silent
fi

if [[ "${PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:-}" != "1" ]]; then
  npx playwright install chromium
fi

echo "[payment-demo-e2e] §4.2 Browser E2E (headless + screenshots)"
npm run test:e2e:payment 2>&1 | tee artifacts/playwright-result.txt

echo "[payment-demo-e2e] OK — artifacts:"
ls -la artifacts/
ls -la artifacts/screenshots/ 2>/dev/null || true

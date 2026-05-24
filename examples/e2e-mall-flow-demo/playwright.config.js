const path = require("node:path");

const demoRoot = __dirname;
const python =
  process.env.E2E_MALL_FLOW_DEMO_PYTHON ||
  process.env.SHOP_CHECKOUT_DEMO_PYTHON ||
  process.env.PAYMENT_DEMO_PYTHON ||
  path.join(demoRoot, ".venv", "bin", "python3");

/** @type {import('@playwright/test').PlaywrightTestConfig} */
module.exports = {
  testDir: "./tests/e2e/browser",
  timeout: 30_000,
  use: {
    baseURL: "http://127.0.0.1:8766",
    headless: true,
    screenshot: "on",
    video: "off",
  },
  outputDir: "artifacts/playwright-test-results",
  reporter: [
    ["list"],
    ["html", { outputFolder: "artifacts/playwright-report", open: "never" }],
    ["junit", { outputFile: "artifacts/playwright-junit.xml" }],
  ],
  webServer: {
    command: `${python} -m uvicorn shop_checkout_service.app:create_app --factory --host 127.0.0.1 --port 8766`,
    cwd: demoRoot,
    env: { PYTHONPATH: demoRoot },
    url: "http://127.0.0.1:8766/shop",
    reuseExistingServer: !process.env.CI,
  },
};

const path = require("node:path");

const demoRoot = __dirname;
const python =
  process.env.STORE_ADMIN_DEMO_PYTHON ||
  path.join(demoRoot, ".venv", "bin", "python3");

/** @type {import('@playwright/test').PlaywrightTestConfig} */
module.exports = {
  testDir: "./tests/e2e/browser",
  timeout: 30_000,
  use: {
    baseURL: "http://127.0.0.1:8767",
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
    command: `${python} -m uvicorn store_admin_service.app:create_app --factory --host 127.0.0.1 --port 8767`,
    cwd: demoRoot,
    env: { PYTHONPATH: demoRoot },
    url: "http://127.0.0.1:8767/admin",
    reuseExistingServer: !process.env.CI,
  },
};

const path = require("node:path");

const demoRoot = __dirname;
const python =
  process.env.PAYMENT_DEMO_PYTHON ||
  path.join(demoRoot, ".venv", "bin", "python3");

/** @type {import('@playwright/test').PlaywrightTestConfig} */
module.exports = {
  testDir: "./tests/e2e/browser",
  timeout: 30_000,
  // 共用单进程 uvicorn + 内存 SQLite，并行 browser 会触发 commit 竞态
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:8765",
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
    command: `${python} -m uvicorn payment_service.app:create_app --factory --host 127.0.0.1 --port 8765`,
    cwd: demoRoot,
    env: { PYTHONPATH: demoRoot },
    url: "http://127.0.0.1:8765/checkout",
    reuseExistingServer: !process.env.CI,
  },
};

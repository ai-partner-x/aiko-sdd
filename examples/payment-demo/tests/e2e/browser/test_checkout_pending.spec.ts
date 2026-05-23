/**
 * PD 验收 E2E — TC-PAY-UI-E2E-001 / ACC-PAY-CREATE-001
 *
 * trace:
 *   - openspec/changes/payment-pd/acceptance.mdx#ACC-PAY-CREATE-001
 *   - openspec/changes/payment-test/test-cases.mdx#TC-PAY-UI-E2E-001
 */
import { expect, test } from "@playwright/test";

import { captureEvidenceScreenshot } from "./evidence";

test("checkout to pending page shows paymentId", async ({ page }) => {
  await page.goto("/checkout");
  await page.getByRole("button", { name: "登录 USER-01" }).click();
  await expect(page.getByText("已登录 USER-01")).toBeVisible();

  await page.locator("#order-id").fill("ORD-1001");
  await page.locator("#amount").fill("99.5");
  await page.getByRole("button", { name: "去支付" }).click();

  await expect(page).toHaveURL(/\/payment\/pending/);
  await expect(page.getByText("处理中/pending")).toBeVisible();
  await expect(page.locator("#payment-id")).not.toHaveText("-");
  await expect(page.locator("#amount")).toHaveText("99.5");

  const shot = await captureEvidenceScreenshot(
    page,
    "TC-PAY-UI-E2E-001",
    "pending-final",
  );
  await test.info().attach("evidence-screenshot", {
    path: shot.absolute,
    contentType: "image/png",
  });
});

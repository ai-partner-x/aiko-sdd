/**
 * PD 验收 E2E — TC-PAY-UI-E2E-002 / ACC-PAY-FLOW-001
 *
 * trace:
 *   - openspec/changes/payment-pd/acceptance.mdx#ACC-PAY-FLOW-001
 *   - openspec/changes/payment-test/test-cases.mdx#TC-PAY-UI-E2E-002
 */
import { expect, test } from "@playwright/test";

import { captureEvidenceScreenshot } from "./evidence";

test("simulate payment success and order detail shows paid", async ({ page }) => {
  await page.goto("/checkout");
  await page.getByRole("button", { name: "登录 USER-01" }).click();
  await page.locator("#order-id").fill("ORD-1001");
  await page.locator("#amount").fill("99.5");
  await page.getByRole("button", { name: "去支付" }).click();

  await expect(page).toHaveURL(/\/payment\/pending/);
  await page.getByRole("button", { name: "模拟支付成功" }).click();

  await expect(page).toHaveURL(/\/payment\/success/);
  await expect(page.getByRole("heading", { name: "支付成功" })).toBeVisible();

  await page.getByRole("link", { name: "查看订单详情" }).click();
  await expect(page.getByText("已支付")).toBeVisible();

  const shot = await captureEvidenceScreenshot(
    page,
    "TC-PAY-UI-E2E-002",
    "order-paid-final",
  );
  await test.info().attach("evidence-screenshot", {
    path: shot.absolute,
    contentType: "image/png",
  });
});

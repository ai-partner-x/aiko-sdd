/**
 * TC-SC-UI-E2E-001 / ACC-SC-FLOW-001
 */
import { expect, test } from "@playwright/test";

import { captureEvidenceScreenshot } from "./evidence";

test("shop select product to pending payment", async ({ page }) => {
  await page.goto("/shop");
  await page.getByRole("button", { name: "登录 USER-01" }).click();
  await expect(page.getByText("已登录 USER-01")).toBeVisible();

  await page.getByRole("button", { name: "立即购买" }).first().click();
  await expect(page).toHaveURL(/\/checkout\?productId=/);

  await page.getByRole("button", { name: "登录 USER-01" }).click();
  await expect(page.getByText("已选商品：无线鼠标")).toBeVisible();
  await page.getByRole("button", { name: "确认并支付" }).click();

  await expect(page).toHaveURL(/\/payment\/pending/);
  await expect(page.getByText("处理中/pending")).toBeVisible();
  await expect(page.locator("#payment-id")).not.toHaveText("-");

  const shot = await captureEvidenceScreenshot(page, "TC-SC-UI-E2E-001", "pending-final");
  await test.info().attach("evidence-screenshot", { path: shot.absolute, contentType: "image/png" });
});

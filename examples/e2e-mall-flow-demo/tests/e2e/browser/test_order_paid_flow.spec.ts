/**
 * TC-EMF-UI-E2E-002 / ACC-EMF-ORDER-PAID
 * /shop 登录 → 选商品 → /checkout 提交 → /pay 完成 → 订单详情显示 paid
 */
import { expect, test } from "@playwright/test";

import { captureEvidenceScreenshot } from "./evidence";

test("order paid flow shows paid on order detail", async ({ page }) => {
  await page.goto("/shop");
  await page.getByRole("button", { name: "登录 USER-01" }).click();
  await page.getByRole("button", { name: "立即购买" }).first().click();
  await page.getByRole("button", { name: "登录 USER-01" }).click();
  await page.getByRole("button", { name: "确认并支付" }).click();
  await expect(page).toHaveURL(/\/payment\/pending/);

  await page.getByRole("button", { name: "模拟支付成功" }).click();
  await expect(page).toHaveURL(/\/payment\/success/);

  await page.getByRole("link", { name: "查看订单" }).click();
  await expect(page.getByText("已支付")).toBeVisible();

  const shot = await captureEvidenceScreenshot(page, "TC-EMF-UI-E2E-002", "order-paid-final");
  await test.info().attach("evidence-screenshot", { path: shot.absolute, contentType: "image/png" });
});

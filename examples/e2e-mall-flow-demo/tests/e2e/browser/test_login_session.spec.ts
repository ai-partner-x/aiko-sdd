/**
 * TC-EMF-UI-E2E-001 / ACC-EMF-LOGIN-SUCCESS
 * /shop 登录入口 → 已登录态可见；登录前购买跳转保留 productId
 */
import { expect, test } from "@playwright/test";

import { captureEvidenceScreenshot } from "./evidence";

test("login establishes session visible in shop header", async ({ page }) => {
  await page.goto("/shop");

  await page.getByRole("button", { name: "登录 USER-01" }).click();
  await expect(page.getByText("已登录 USER-01")).toBeVisible();

  const shot = await captureEvidenceScreenshot(page, "TC-EMF-UI-E2E-001", "logged-in");
  await test.info().attach("evidence-screenshot", { path: shot.absolute, contentType: "image/png" });
});

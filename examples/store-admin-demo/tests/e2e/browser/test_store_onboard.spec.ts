/**
 * TC-SA-UI-E2E-001 / ACC-SA-FLOW-001
 */
import { expect, test } from "@playwright/test";

import { captureEvidenceScreenshot } from "./evidence";

test("admin create store and list product", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "创建店铺" }).click();
  await expect(page.getByText(/已创建/)).toBeVisible();

  await page.getByRole("button", { name: "上架" }).click();
  await expect(page.getByText(/已上架/)).toBeVisible();
  await expect(page.locator('[data-testid="product-row"]')).toHaveCount(1);

  const shot = await captureEvidenceScreenshot(page, "TC-SA-UI-E2E-001", "product-listed");
  await test.info().attach("evidence-screenshot", {
    path: shot.absolute,
    contentType: "image/png",
  });
});

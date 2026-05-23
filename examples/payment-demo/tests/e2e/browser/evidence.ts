import fs from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";

/** Stable paths referenced by payment-test/test-evidence.mdx */
export const EVIDENCE_SCREENSHOT_DIR = path.resolve(
  __dirname,
  "../../../artifacts/screenshots",
);

export async function captureEvidenceScreenshot(
  page: Page,
  tcId: string,
  step: string,
): Promise<{ absolute: string; relative: string }> {
  fs.mkdirSync(EVIDENCE_SCREENSHOT_DIR, { recursive: true });
  const filename = `${tcId}-${step}.png`;
  const absolute = path.join(EVIDENCE_SCREENSHOT_DIR, filename);
  await page.screenshot({ path: absolute, fullPage: true });
  const relative = path.relative(path.resolve(__dirname, "../../.."), absolute);
  return { absolute, relative };
}

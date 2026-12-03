import { expect, test } from "@playwright/test";
import { alarms, load, openExamples, result, shown } from "./helpers";

test("another file opened, the previous file's results are gone", async ({ page }) => {
  await load(page);
  expect(alarms(await result(page))).toBeGreaterThan(1);
  await openExamples(page);
  await page.locator('[data-example="difference-same"]').locator("button").first().click();
  expect(await shown(page)).toBeNull();
  expect(alarms(await result(page))).toBe(1);
});

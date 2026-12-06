import { expect, test } from "@playwright/test";
import { load, openExamples, result } from "./helpers";

test("the interactive engine stops at a breakpoint and prints the state", async ({ page }) => {
  await load(page);
  await result(page);
  await openExamples(page);
  await page.locator('[data-example="loop-bound"]').locator("button").first().click();
  await result(page);
  await page.getByText("Interactive terminal", { exact: true }).click();
  const terminal = page.locator(".xterm-rows");
  await expect(terminal).toContainText("mopsa >>");
  await page.locator(".xterm").click();
  for (const line of ["b 6", "c", "print i"]) {
    await page.keyboard.type(line);
    await page.keyboard.press("Enter");
  }
  await expect(terminal).toContainText("[10,20]");
});

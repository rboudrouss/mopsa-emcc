import { expect, test } from "@playwright/test";
import { editorText, load, result } from "./helpers";

test("loads and analyzes the default C example, its alarms in the editor", async ({ page }) => {
  await load(page);
  expect(await editorText(page)).toContain("reverse");
  const r = await result(page);
  expect(r.failed).toBeNull();
  expect(r.total).toBeGreaterThan(0);
  expect(r.errors + r.warnings).toBeGreaterThan(0);
  await expect(page.locator(".mopsa-error-span, .mopsa-warn-span").first()).toBeAttached();
  await expect(page.getByText("Checks", { exact: true })).toBeVisible();
});

test("a parse error is reported", async ({ page }) => {
  await load(page);
  await result(page);
  await page.locator(".monaco-editor .view-lines").click();
  const mac = await page.evaluate(() => /Macintosh/.test(navigator.userAgent));
  await page.keyboard.press(mac ? "Meta+A" : "Control+A");
  await page.keyboard.type("this is not C");
  await expect.poll(() => editorText(page)).toBe("this is not C");
  await expect.poll(async () => (await result(page)).failed).not.toBeNull();
});

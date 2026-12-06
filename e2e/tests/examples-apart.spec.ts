import { expect, test, type Page } from "@playwright/test";
import { alarms, load, openExamples, result } from "./helpers";

interface Saved {
  fileContents: Record<string, string>;
  optionValues: Record<string, unknown>;
}

const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("mopsa-state") ?? "null") as Saved | null);
const savedPaths = async (page: Page) => Object.keys((await saved(page))?.fileContents ?? {});
const treeItem = (page: Page, name: string) => page.locator('[role="tree"]').getByText(name, { exact: true });
const apart = (page: Page) => page.getByText("example, not in your files");

async function openFiles(page: Page) {
  if (!(await page.locator('[role="tree"]').isVisible())) await page.locator('button[title="Files"]').click();
  await expect(page.locator('[role="tree"]')).toBeVisible();
}

test("an example opens apart from the files, which keep their settings", async ({ page }) => {
  await load(page);
  await result(page);
  await expect.poll(() => savedPaths(page)).toContain("c-single/example.c");

  await openExamples(page);
  const item = page.locator('[data-example="loop-bound"]');
  await item.locator("button").first().click();
  await expect(apart(page)).toBeVisible();
  const octagons = item.getByRole("button", { name: /Octagons/ });
  await octagons.click();
  await expect(octagons).toHaveAttribute("aria-pressed", "true");
  expect(alarms(await result(page))).toBe(0);
  await page.waitForTimeout(1500);
  expect((await savedPaths(page)).filter((p) => p.endsWith("loop.u"))).toEqual([]);
  expect((await saved(page))?.optionValues["-numeric"]).not.toBe("octagon");

  await openFiles(page);
  await expect(treeItem(page, "loop-bound")).toHaveCount(0);
  await treeItem(page, "example.c").first().click();
  await expect(apart(page)).toHaveCount(0);
  expect(alarms(await result(page))).toBeGreaterThan(1);
  await page.waitForTimeout(1500);
  expect((await saved(page))?.optionValues["-numeric"]).not.toBe("octagon");
});

test("Add to my files keeps an example, editing it too", async ({ page }) => {
  await load(page);
  await result(page);
  await openExamples(page);

  const loop = page.locator('[data-example="loop-bound"]');
  await loop.locator("button").first().click();
  await loop.getByRole("button", { name: "Add to my files" }).click();
  await expect(loop.getByText("In your files, in loop-bound/")).toBeVisible();
  await expect(apart(page)).toHaveCount(0);
  await expect.poll(() => savedPaths(page)).toContain("loop-bound/loop.u");

  const max = page.locator('[data-example="max"]');
  await max.locator("button").first().click();
  await expect(apart(page)).toBeVisible();
  await page.locator(".monaco-editor .view-line").first().click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(apart(page)).toHaveCount(0);
  await expect(max.getByText("In your files, in max/")).toBeVisible();
  await expect.poll(() => savedPaths(page)).toContain("max/max.u");
  expect((await saved(page))?.fileContents["max/max.u"]).toMatch(/^int max\(int i, int j\) \{\n[ \t]*\n/);

  await openFiles(page);
  await expect(treeItem(page, "loop-bound")).toBeVisible();
  await expect(treeItem(page, "max")).toBeVisible();
});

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

test("a file dragged out of its folder lands at the root", async ({ page }) => {
  await load(page);
  const file = page.getByRole("treeitem").filter({ hasText: "stack.c" });
  await expect(file).toHaveAttribute("aria-level", "2");
  const target = page.getByRole("treeitem").filter({ hasText: /^python/ });
  await file.dragTo(target, { sourcePosition: { x: 40, y: 10 }, targetPosition: { x: 2, y: 2 } });
  await expect(page.getByRole("treeitem").filter({ hasText: "stack.c" })).toHaveAttribute("aria-level", "1");
});

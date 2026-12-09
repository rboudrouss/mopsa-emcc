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
  const box = await file.boundingBox();
  const target = page.getByRole("treeitem").filter({ hasText: /^python/ });
  const targetBox = await target.boundingBox();
  await page.mouse.move(box!.x + 40, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x + 30, box!.y + box!.height);
  await page.mouse.move(targetBox!.x + 2, targetBox!.y + 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole("treeitem").filter({ hasText: "stack.c" })).toHaveAttribute("aria-level", "1");
});

import { expect, test } from "@playwright/test";
import { alarms, editorText, load, openExamples, result } from "./helpers";

test("a link brings the example, its configuration and its options", async ({ page, browser }) => {
  await load(page);
  await result(page);
  await openExamples(page);
  const item = page.locator('[data-example="max"]');
  await item.locator("button").first().click();
  const octagons = item.getByRole("button", { name: /Octagons/ });
  await octagons.click();
  await expect(octagons).toHaveAttribute("aria-pressed", "true");
  expect(alarms(await result(page))).toBe(0);

  await page.locator('button[aria-label="Share"]').click();
  const field = page.locator('input[aria-label="The link"]');
  await expect(field).not.toHaveValue("");
  const link = await field.inputValue();
  expect(link).toContain("#share=");

  const other = await browser.newContext();
  const visitor = await other.newPage();
  await load(visitor, link);
  await expect.poll(() => editorText(visitor)).toContain("int max(");
  await expect.poll(async () => alarms(await result(visitor))).toBe(0);
  await openExamples(visitor);
  await expect(visitor.locator('[data-example="max"]').getByRole("button", { name: /Octagons/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await other.close();
});

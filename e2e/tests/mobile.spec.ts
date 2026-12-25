import { expect, test } from "@playwright/test";
import { load } from "./helpers";

test.use({ viewport: { width: 390, height: 800 } });

test("on a phone, one file per language", async ({ page }) => {
  await load(page);
  const language = page.getByLabel("Language");
  await expect(language).toHaveValue("c");
  await expect(page.locator('button:has-text("Files")')).toHaveCount(0);

  await language.selectOption("python");
  await expect(page.getByText("example.py", { exact: true })).toBeVisible();
  await expect(page.locator(".monaco-editor .view-lines")).toContainText("def");

  await language.selectOption("universal");
  await expect(page.getByText("example.u", { exact: true })).toBeVisible();
});

import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { alarms, editorText, expectedAlarms, load, openExamples, result } from "./helpers";

const source = readFileSync(new URL("../../frontend/src/lib/examples.ts", import.meta.url), "utf8");
const ids = [...source.matchAll(/^ {4}id: "([^"]+)"/gm)].map((m) => m[1]);

test("the examples are listed", () => {
  expect(ids.length).toBeGreaterThan(10);
});

for (const id of ids)
  test(`example ${id}: the alarms of each configuration`, async ({ page }) => {
    await load(page);
    await result(page);
    await openExamples(page);
    const item = page.locator(`[data-example="${id}"]`);
    await item.locator("button").first().click();
    const steps = item.getByRole("group", { name: "Configurations" }).getByRole("button");
    await expect(steps.first()).toHaveAttribute("aria-pressed", "true");
    expect((await editorText(page)).replace(/#include/g, ""), "a comment in the example").not.toMatch(/\/\/|\/\*|#/);
    const count = await steps.count();
    for (let i = 0; i < count; i++) {
      const step = steps.nth(i);
      const label = (await step.textContent()) ?? "";
      if (i > 0) await step.click();
      await expect(step).toHaveAttribute("aria-pressed", "true");
      const r = await result(page);
      expect.soft(r.failed, `${label}: the analysis fails`).toBeNull();
      expect.soft(alarms(r), label).toBe(expectedAlarms(label));
    }
  });

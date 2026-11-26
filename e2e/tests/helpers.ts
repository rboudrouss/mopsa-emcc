import { expect, type Page } from "@playwright/test";

export interface Result {
  failed: string | null;
  total: number;
  safe: number;
  warnings: number;
  errors: number;
}

export async function load(page: Page, url = "") {
  page.on("pageerror", (e) => console.log(`[pageerror] ${e.message}`));
  await page.goto(url);
  await expect(page.locator(".monaco-editor").first()).toBeVisible();
}

/** The results of the analysis shown, once it is over, other than `stale`. */
export async function result(page: Page, stale?: Result): Promise<Result> {
  const handle = await page.waitForFunction(
    (stale) => {
      const spans = [...document.querySelectorAll("span")];
      if (spans.some((s) => s.textContent === "Analysis failed, see Raw output below"))
        return {
          failed:
            spans.find((s) => s.textContent === "Analysis failed, see Raw output below")?.nextElementSibling
              ?.textContent ?? "",
          total: 0,
          safe: 0,
          warnings: 0,
          errors: 0,
        };
      const tile = (label: string) =>
        spans.find((s) => s.textContent === label)?.previousElementSibling?.textContent ?? null;
      const time = tile("Time");
      if (!time || time === "—") return null;
      const r = {
        failed: null,
        total: Number(tile("Total")),
        safe: Number(tile("Safe")),
        warnings: Number(tile("Warnings")),
        errors: Number(tile("Errors")),
      };
      return stale && JSON.stringify(r) === JSON.stringify(stale) ? null : r;
    },
    stale,
    { timeout: 3 * 60 * 1000, polling: 250 },
  );
  return (await handle.jsonValue()) as Result;
}

export const alarms = (r: Result) => r.warnings + r.errors;

export async function editorText(page: Page) {
  return page.evaluate(() =>
    (document.querySelector(".monaco-editor .view-lines")?.textContent ?? "").replace(/\u00a0/g, " "),
  );
}

export async function openExamples(page: Page) {
  const list = page.locator("[data-example]").first();
  if (!(await list.isVisible())) await page.locator('button[title="Examples"]').click();
  await expect(list).toBeVisible();
}

/** The expected alarms a step's button shows: "no alarm", "1 alarm", "N alarms". */
export function expectedAlarms(label: string) {
  if (/no alarm/.test(label)) return 0;
  const m = /(\d+) alarms?/.exec(label);
  if (!m) throw new Error(`no alarm count in ${label}`);
  return Number(m[1]);
}

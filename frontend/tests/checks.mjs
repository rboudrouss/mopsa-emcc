// The checks of the results panel and the alarms (headless Chromium):
//   - a check unfolds into its alarms, of every file; clicking one in
//     another file opens that file at its line, and selects its card in the
//     strip under the code;
//   - clicking a card of the strip selects the alarm in the checks;
//   - the safe checks of a check are shown in the code from its list;
//   - a pinned run, then another domain: the gone alarm kept, struck, in the
//     checks, the strip and the margin, and told above the checks; back to
//     the first domain: the alarm new, and what changed in the domains;
//   - on a phone, clicking an alarm of the Results tab shows the code at
//     its line.
//   node tests/checks.mjs [URL]   (default http://localhost:5173/, `pnpm dev`)
import { launch } from "./launch.mjs";

const url = process.argv[2] ?? process.env.MOPSA_URL ?? "http://localhost:5173/";
const browser = await launch();
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failed++;
};

async function fresh(viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript(() => {
    if (!sessionStorage.getItem("started")) {
      sessionStorage.setItem("started", "1");
      localStorage.clear();
    }
    window.__runs = [];
    let v;
    Object.defineProperty(window, "mopsaJs", {
      configurable: true,
      get: () => v,
      set(x) {
        const analyze = x.analyze;
        x.analyze = function (...args) {
          const run = { done: false };
          window.__runs.push(run);
          const p = analyze.apply(this, args);
          p.finally(() => (run.done = true));
          return p;
        };
        v = x;
      },
    });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(120000);
  page.on("pageerror", (e) => console.log(`[pageerror] ${e.message}`));
  await page.goto(url);
  await page.waitForSelector(".monaco-editor");
  await idle(page);
  return page;
}
const runs = (page) => page.evaluate(() => window.__runs.length);
const idle = (page, from = 0) =>
  page.waitForFunction(
    (from) => window.__runs.length > from && window.__runs.every((r) => r.done),
    from,
  );
const treeItem = (page, name) =>
  page.locator('[role="tree"]').getByText(name, { exact: true }).first();
const editorText = (page) =>
  page.evaluate(() => document.querySelector(".monaco-editor .view-lines")?.textContent ?? "");
const cursorLine = (page) =>
  page.evaluate(() => Number(document.querySelector(".monaco-editor .active-line-number")?.textContent));
const unfold = (page, title) => page.locator(`[data-check-title="${title}"]`).click();
const listed = (page) => page.locator("button[data-alarm]");
const strip = (page) => page.locator("div[data-alarm]");
const selected = (loc) => loc.and(loc.page().locator('[data-selected="true"]'));
const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 10000 }).then(() => true, () => false);

// ── Unfold, jump to another file, shared selection ───────────────────────────
let page = await fresh();
let from = await runs(page);
await treeItem(page, "main.c").click();
await idle(page, from);
await unfold(page, "Invalid memory access");
const inStack = listed(page).and(page.locator('[data-where^="stack.c:"]')).first();
const where = await inStack.getAttribute("data-where");
check(/^stack\.c:\d+$/.test(where), `unfolded, an alarm of another file: ${where}`);
const line = Number(where.split(":")[1]);
await inStack.click();
check(
  await until(page, () => document.querySelector(".monaco-editor .view-lines")?.textContent.includes("CAPACITY")),
  "clicked: stack.c open",
);
check(await until(page, (l) => Number(document.querySelector(".monaco-editor .active-line-number")?.textContent) === l, line), `at line ${line}: ${await cursorLine(page)}`);
check((await selected(strip(page)).count()) === 1 && (await selected(strip(page)).getAttribute("data-where")) === where, "its card selected in the strip");
check((await page.locator(".mopsa-selected-alarm-line").count()) === 1, "its line marked");

from = await runs(page);
await treeItem(page, "main.c").click();
await until(page, () => document.querySelector(".monaco-editor .view-lines")?.textContent.includes("pop()"));
check((await runs(page)) === from, "back to main.c, no new run");
await strip(page).and(page.locator(`[data-where="${where}"]`)).first().click();
check((await selected(listed(page)).count()) === 1 && (await selected(listed(page)).getAttribute("data-where")) === where, "a card of the strip clicked: selected in the checks");
check((await editorText(page)).includes("pop()") && (await cursorLine(page)) !== line, `the call in main.c shown, line ${await cursorLine(page)}`);

await page.locator("[data-show-safe]").first().click();
check(await until(page, () => document.querySelectorAll(".mopsa-safe-glyph").length > 0), "its safe checks shown in the code");
await page.locator("[data-show-safe]").first().click();

// ── Run differences in place ─────────────────────────────────────────────────
from = await runs(page);
await treeItem(page, "example.c").click();
await idle(page, from);
await page.getByText(/^Pin as baseline$/).click();
check(await until(page, () => document.body.innerText.includes("Pinned. The next runs")), "pinned, told");
await page.locator('button[title="Domains"]').click();
from = await runs(page);
await page.getByText("Per function", { exact: true }).click();
await idle(page, from);
const compare = await page.locator("[data-compare]").innerText();
check(/\b1 alarm gone\./.test(compare) && compare.includes("Since the pinned run"), `told above the checks: ${compare.replace(/\n/g, " / ")}`);
check(compare.includes("Enabled relations per function."), "what changed in the domains");
await unfold(page, "Invalid memory access");
const gone = listed(page).and(page.locator('[data-status="gone"]'));
check((await gone.count()) === 1, `gone, in the checks: ${(await gone.allInnerTexts()).join(" ").replace(/\n/g, " ")}`);
check((await strip(page).and(page.locator('[data-status="gone"]')).count()) === 1, "and in the strip");
check((await page.locator(".mopsa-gone-line").count()) === 1, "and in the margin");
const goneLine = Number((await gone.getAttribute("data-where")).split(":")[1]);
await gone.click();
check(await until(page, (l) => Number(document.querySelector(".monaco-editor .active-line-number")?.textContent) === l, goneLine), `clicked: its line ${goneLine}`);

await page.getByText(/^Unpin$/).click();
await page.getByText(/^Pin as baseline$/).click();
from = await runs(page);
await page.getByText("None", { exact: true }).first().click();
await idle(page, from);
const back = await page.locator("[data-compare]").innerText();
check(/\b1 new alarm\./.test(back) && back.includes("Disabled relations per function."), `back to None: ${back.replace(/\n/g, " / ")}`);
check((await strip(page).and(page.locator('[data-status="new"]')).count()) === 1, "new, in the strip");
await unfold(page, "Invalid memory access");
check((await listed(page).and(page.locator('[data-status="new"]')).count()) === 1, "and in the checks");
await page.close();

// ── Phone ────────────────────────────────────────────────────────────────────
page = await fresh({ width: 390, height: 844 });
await page.getByRole("button", { name: /^Results/ }).click();
await unfold(page, "Invalid memory access");
const alarm = listed(page).last();
const at = Number((await alarm.getAttribute("data-where")).split(":")[1]);
await alarm.click();
check(await page.locator(".monaco-editor").isVisible(), "phone: an alarm clicked, the code shown");
check(
  await until(page, (l) => {
    const n = document.querySelector(".monaco-editor .active-line-number");
    const box = n?.getBoundingClientRect();
    const view = document.querySelector(".monaco-editor").getBoundingClientRect();
    return Number(n?.textContent) === l && box.top >= view.top && box.bottom <= view.bottom;
  }, at),
  `its line ${at} in view`,
);
await page.close();

await browser.close();
if (failed) {
  console.log(`${failed} failed`);
  process.exit(1);
}

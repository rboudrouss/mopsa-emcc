// What is analysed with the open file (headless Chromium):
//   - a file in no workspace, at the root or in a plain folder: alone (its
//     division by zero found, the other mains left out), told beside the tabs;
//   - a Python file there: the entry points offered are its own;
//   - a file of a workspace: with the workspace's files, told;
//   - Import folder: the folder a workspace.
//   node tests/scope.mjs [URL]   (default http://localhost:5173/, `pnpm dev`)
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launch } from "./launch.mjs";

const url = process.argv[2] ?? process.env.MOPSA_URL ?? "http://localhost:5173/";
const browser = await launch();
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failed++;
};

async function fresh(seed = null) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript((seed) => {
    if (!sessionStorage.getItem("started")) {
      sessionStorage.setItem("started", "1");
      localStorage.clear();
      if (seed) localStorage.setItem("mopsa-state", seed);
    }
    window.__runs = [];
    let v;
    Object.defineProperty(window, "mopsaJs", {
      configurable: true,
      get: () => v,
      set(x) {
        const analyze = x.analyze;
        x.analyze = function (opts, ...rest) {
          const run = { files: opts.filter((a) => /^\/(?!share\/)/.test(a)), done: false };
          window.__runs.push(run);
          const p = analyze.call(this, opts, ...rest);
          p.finally(() => (run.done = true));
          return p;
        };
        v = x;
      },
    });
  }, seed);
  const page = await context.newPage();
  page.setDefaultTimeout(120000);
  page.on("pageerror", (e) => console.log(`[pageerror] ${e.message}`));
  return page;
}
const treeItem = (page, name) => page.locator('[role="tree"]').getByText(name, { exact: true }).first();
const scope = (page) => page.locator("text=/^analysed:/").first().innerText();
// The files of the last run started after `from`, once over.
async function lastRun(page, from) {
  await page.waitForFunction((from) => window.__runs.length > from && window.__runs.at(-1).done, from);
  return page.evaluate(() => window.__runs.at(-1).files);
}
const runs = (page) => page.evaluate(() => window.__runs.length);
const loaded = async (page) => {
  await page.goto(url);
  await page.waitForSelector(".monaco-editor");
  await page.waitForFunction(() => window.__runs.length && window.__runs.every((r) => r.done));
};

// ── A new file at the root ────────────────────────────────────────────────────
let page = await fresh();
await loaded(page);
check((await scope(page)) === "analysed: workspace c-single", "an example: its workspace");
const below = await treeItem(page, "example.u").boundingBox();
await page.mouse.click(below.x + 40, below.y + 120, { button: "right" });
await page.getByText("New File", { exact: true }).click();
await page.waitForTimeout(500);
await page.keyboard.press("Control+A");
await page.keyboard.type("bla.c");
await page.keyboard.press("Enter");
await treeItem(page, "bla.c").click();
let from = await runs(page);
await page.locator(".monaco-editor textarea").first().focus();
await page.keyboard.press("Control+A");
await page.keyboard.type("int main(void) { int x = 1 / 0; return x; }\n");
let files = await lastRun(page, from);
check(JSON.stringify(files) === '["/bla.c"]', `alone: ${files.join(" ")}`);
check((await scope(page)) === "analysed: bla.c alone", "told beside the tabs");
await page.waitForSelector("text=/^1 issue$/i");
check(true, "its division by zero found");
const base = JSON.parse(await page.evaluate(() => localStorage.getItem("mopsa-state")));
await page.close();

// ── A plain folder, a Python file at the root ─────────────────────────────────
const id = () => Math.random().toString(36).slice(2, 10);
base.fileTree.push(
  { id: id(), name: "dir", children: [{ id: id(), name: "x.c" }, { id: id(), name: "y.c" }] },
  { id: id(), name: "bla.py" },
);
Object.assign(base.fileContents, {
  "dir/x.c": "int main(void) { return 0; }\n",
  "dir/y.c": "int main(void) { return 1; }\n",
  "bla.py": "x = 1\n",
});
page = await fresh(JSON.stringify(base));
await loaded(page);
from = await runs(page);
await treeItem(page, "x.c").click();
files = await lastRun(page, from);
check(JSON.stringify(files) === '["/dir/x.c"]', `a plain folder's file alone: ${files.join(" ")}`);
check((await scope(page)) === "analysed: x.c alone", "told");
from = await runs(page);
await treeItem(page, "bla.py").click();
files = await lastRun(page, from);
check(JSON.stringify(files) === '["/bla.py"]', `a Python file alone: ${files.join(" ")}`);
await page.locator('button[title="Choose Python entry point"]').click();
const offered = await page.locator('button[title="Choose Python entry point"] + div + div button').allInnerTexts();
check(offered.length === 2 && offered[1] === "bla.py", `its entry points: ${offered.join(", ")}`);
await page.close();

// ── Import folder ─────────────────────────────────────────────────────────────
const dir = mkdtempSync(join(tmpdir(), "mopsa-scope-"));
mkdirSync(join(dir, "proj"));
writeFileSync(join(dir, "proj/pmain.c"), "int f(int);\nint main(void) { return f(0); }\n");
writeFileSync(join(dir, "proj/plib.c"), "int f(int d) { return 1 / d; }\n");
page = await fresh();
await loaded(page);
const under = await treeItem(page, "example.u").boundingBox();
await page.mouse.click(under.x + 40, under.y + 120, { button: "right" });
const chooser = page.waitForEvent("filechooser");
await page.getByText("Import folder…", { exact: true }).click();
await (await chooser).setFiles(join(dir, "proj"));
await treeItem(page, "proj").waitFor();
if (!(await treeItem(page, "pmain.c").count())) await treeItem(page, "proj").click();
from = await runs(page);
await treeItem(page, "pmain.c").click();
files = await lastRun(page, from);
check(JSON.stringify(files) === '["/proj","/proj/plib.c","/proj/pmain.c"]', `the imported folder a workspace: ${files.join(" ")}`);
check((await scope(page)) === "analysed: workspace proj", "told");
await page.close();

await browser.close();
if (failed) {
  console.log(`${failed} failed`);
  process.exit(1);
}

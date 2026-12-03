// Files at the root, workspaces and links (headless Chromium):
//   - a file at the root, analysed on its own: its #include "stack.h" marked
//     orange, told beside the tabs; the quick fix puts it, stack.h and
//     stack.c in a new workspace, then analysed together;
//   - what Mopsa does not find marked where it says so: #include "absent.h",
//     import absent (not the modules of its stubs); import absentmod in a
//     C+Python workspace, where Mopsa says nothing, from the files;
//   - no mark on the examples, nor on those of the Examples panel;
//   - a link opens in a temporary session: the visitor's saved files
//     untouched, told in the top bar, loaded again as sent, a warning before
//     leaving it changed; Keep a copy at the root, Download, Back to my
//     files; the Share dialog without a choice of a temporary session.
//   node tests/workspaces.mjs [URL]   (default http://localhost:5173/, `pnpm dev`)
import { deflateRawSync } from "node:zlib";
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
  page.on("dialog", (d) => {
    page.dialogs = [...(page.dialogs ?? []), d.type()];
    void d.accept();
  });
  return page;
}
const settled = (page) =>
  page.waitForFunction(() => window.__runs.length && window.__runs.every((r) => r.done));
const loaded = async (page, to = url) => {
  await page.goto(to);
  await page.waitForSelector(".monaco-editor");
  await settled(page);
};
const treeItem = (page, name) =>
  page.locator('[role="tree"]').getByText(name, { exact: true }).first();
const open = async (page, name) => {
  const from = await page.evaluate(() => window.__runs.length);
  await treeItem(page, name).click();
  await page.waitForTimeout(800);
  if ((await page.evaluate(() => window.__runs.length)) > from) await settled(page);
  await page.waitForTimeout(300);
};
const marks = (page) => page.locator(".monaco-editor .squiggly-warning").count();
// The message of the orange mark on that line
async function markOn(page, line) {
  await page.evaluate(() => document.querySelector(".monaco-hover")?.remove());
  await page.locator(".monaco-editor .view-lines").click();
  await page.keyboard.press("Control+Home");
  for (let i = 1; i < line; i++) await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Alt+F8");
  const zone = page.locator(".marker-widget").first();
  await zone.waitFor({ timeout: 5000 }).catch(() => {});
  const text = (await zone.isVisible()) ? await zone.innerText() : "";
  await page.keyboard.press("Escape");
  return text.replace(/\s+/g, " ");
}
const scope = (page) => page.locator("text=/^analysed:/").first().innerText();
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("mopsa-state") ?? "null"));

// The visitor's saved state, with these files at the root (or in folders)
let n = 0;
function seed(base, files, workspaces = []) {
  const s = JSON.parse(JSON.stringify(base));
  for (const [path, text] of Object.entries(files)) {
    let level = s.fileTree;
    let at = "";
    path.split("/").forEach((name, i, all) => {
      at = at ? `${at}/${name}` : name;
      let node = level.find((x) => x.name === name);
      if (!node) {
        node = { id: `t${n++}`, name };
        if (i < all.length - 1) {
          node.children = [];
          if (workspaces.includes(at)) node.isWorkspace = true;
        }
        level.push(node);
      }
      level = node.children ?? [];
    });
    s.fileContents[path] = text;
  }
  return JSON.stringify(s);
}

// ── The examples, and those of the Examples panel: no mark ────────────────────
let page = await fresh();
await loaded(page);
const base = await saved(page);
const examples = Object.keys(base.fileContents);
let marked = [];
for (const path of examples) {
  await open(page, path.split("/").pop());
  if ((await marks(page)) || (await page.locator(".scope-hint").count())) marked.push(path);
}
check(!marked.length, `no mark on the ${examples.length} examples ${marked.join(" ")}`);
await page.getByRole("button", { name: "Examples" }).first().click();
const ids = await page.locator("[data-example]").evaluateAll((l) => l.map((e) => e.dataset.example));
marked = [];
for (const id of ids) {
  const from = await page.evaluate(() => window.__runs.length);
  await page.locator(`[data-example="${id}"] > button`).first().click();
  await page.waitForFunction((f) => window.__runs.length > f, from).catch(() => {});
  await settled(page);
  await page.waitForTimeout(300);
  if (await marks(page)) marked.push(id);
}
check(ids.length >= 13 && !marked.length, `no mark on the ${ids.length} examples of the panel ${marked.join(" ")}`);
await page.close();

// ── A file at the root ────────────────────────────────────────────────────────
const cpython = { main: base.fileContents["c-python/main.py"], mymod: base.fileContents["c-python/mymod.c"] };
page = await fresh(
  seed(
    base,
    {
      "bla.c": '#include "stack.h"\n\nint main(void) {\n  push(1);\n  return pop();\n}\n',
      "stack.h": "void push(int);\nint pop(void);\n",
      "stack.c": "int t[1];\nint n;\nvoid push(int x) { t[n++] = x; }\nint pop(void) { return t[n]; }\n",
      "inc.c": '#include <stdio.h>\n#include "absent.h"\nint main(void) { return 0; }\n',
      "imp.py": "import random\nimport os, absent\nfrom math import sqrt\nprint(sqrt(4))\n",
      "cp/app.py": "import absentmod\n" + cpython.main,
      "cp/mymod.c": cpython.mymod,
    },
    ["cp"],
  ),
);
await loaded(page);
await open(page, "bla.c");
check((await marks(page)) === 1, "bla.c: one orange mark");
let message = await markOn(page, 1);
check(/stack\.h is read, but stack\.c is not\. Put this file in a workspace with stack\.c/.test(message), `its message: ${message}`);
check((await scope(page)).startsWith("analysed: bla.c alone"), "analysed alone, told");
check(await page.locator(".scope-hint").isVisible(), "a workspace suggested beside the tabs");
check(!(await page.getByText("Invalid memory access").count()), "stack.c's bug not seen");
await page.locator(".monaco-editor .view-lines").click();
await page.keyboard.press("Control+Home");
let from = await page.evaluate(() => window.__runs.length);
await page.keyboard.press("Control+Period");
await page.getByText("Put bla.c, stack.h and stack.c in a new workspace").waitFor();
await page.keyboard.press("Enter");
await page.waitForFunction((f) => window.__runs.length > f && window.__runs.at(-1).done, from);
const files = await page.evaluate(() => window.__runs.at(-1).files);
check(JSON.stringify(files) === '["/bla","/bla/stack.c","/bla/bla.c"]', `the quick fix: a workspace bla, analysed together: ${files.join(" ")}`);
check((await scope(page)) === "analysed: workspace bla", "told");
check((await marks(page)) === 0, "no mark left");
await page.getByText("Invalid memory access").first().waitFor();
check(true, "stack.c's bug found");

await open(page, "inc.c");
message = await markOn(page, 2);
check(message.includes("Not found: absent.h. Mopsa: 'absent.h' file not found."), `#include "absent.h": ${message}`);
check((await marks(page)) === 1, "#include <stdio.h> not marked");
await open(page, "imp.py");
check((await marks(page)) === 1, "imp.py: one mark, none on random, os and math (stubs)");
message = await markOn(page, 2);
check(message.includes("Not found: absent. Mopsa: module absent not found."), `import absent: ${message}`);
await open(page, "app.py");
message = await markOn(page, 1);
check(message.includes("Not found: absentmod. Mopsa looks for absentmod.py"), `C+Python, import absentmod: ${message}`);
check((await marks(page)) === 1, "import mymod (a C module) not marked");
await page.close();

// ── A link ────────────────────────────────────────────────────────────────────
const exo = "int main(void) {\n  int x = 10;\n  return 100 / (x - 10);\n}\n";
const payload = { v: 2, files: [["exo1.c", exo]], active: "exo1.c", workspaces: [] };
const link = `${url}#share=z${deflateRawSync(JSON.stringify(payload)).toString("base64url")}`;
const mine = seed(base, { "mine.c": "int main(void) { return 0; }\n" });
page = await fresh(mine);
await loaded(page);
const own = await page.evaluate(() => localStorage.getItem("mopsa-state"));
await page.goto(link);
await page.waitForFunction(() => location.hash.startsWith("#share="));
await page.getByRole("button", { name: "Temporary session" }).waitFor();
await treeItem(page, "exo1.c").waitFor();
check(true, "the link: told in the top bar");
check(!(await treeItem(page, "mine.c").count()), "the link's file only in the tree");
await page.waitForTimeout(2500);
check((await page.evaluate(() => localStorage.getItem("mopsa-state"))) === own, "the visitor's saved files untouched");
await page.locator(".monaco-editor .view-lines").click();
await page.keyboard.press("Control+End");
await page.keyboard.type("// changed\n");
await page.waitForTimeout(500);
await page.reload();
await page.waitForSelector(".monaco-editor");
await treeItem(page, "exo1.c").waitFor();
check(page.dialogs?.includes("beforeunload"), "leaving it changed asks first");
await page.waitForFunction(() => document.querySelector(".monaco-editor .view-lines")?.textContent.includes("return"));
await page.waitForTimeout(1000);
const text = await page.evaluate(() => document.querySelector(".monaco-editor .view-lines").textContent);
check(text.includes("return") && !text.includes("changed"), `loaded again: the link as sent: ${text}`);
await page.getByRole("button", { name: "Temporary session" }).click();
await page.getByRole("button", { name: /Keep a copy/ }).click();
const [download] = await Promise.all([
  page.waitForEvent("download"),
  page.getByRole("menuitem", { name: /Download exo1\.c/ }).click(),
]);
check(download.suggestedFilename() === "exo1.c", `Download: ${download.suggestedFilename()}`);
await page.getByRole("button", { name: /Keep a copy/ }).click();
await page.getByRole("menuitem", { name: /At the root, as a draft/ }).click();
await page.waitForURL((u) => !u.hash);
await page.waitForSelector("text=Kept 1 file in this browser");
let state = await saved(page);
check(
  state.fileContents["exo1.c"] === exo && state.fileContents["mine.c"] && state.fileContents["c-single/example.c"],
  `Keep a copy, at the root: ${Object.keys(state.fileContents).join(" ")}`,
);
await page.waitForFunction(() => /^analysed: exo1\.c alone/.test(document.body.innerText.match(/analysed:[^\n]*/)?.[0] ?? ""));
check(true, "the kept file open, analysed alone");

const again = await page.evaluate(() => localStorage.getItem("mopsa-state"));
await page.goto(link);
await page.getByRole("button", { name: "Temporary session" }).waitFor();
await treeItem(page, "exo1.c").waitFor();
await page.click('button[aria-label="Share"]');
check(!(await page.locator(".dialog").getByText("Temporary session").count()), "the Share dialog: no choice of a temporary session");
await page.keyboard.press("Escape");
await page.getByRole("button", { name: "Temporary session" }).click();
await page.getByRole("button", { name: /Back to my files/ }).click();
await page.waitForURL((u) => !u.hash);
await treeItem(page, "mine.c").waitFor();
check((await page.evaluate(() => localStorage.getItem("mopsa-state"))) === again, "Back to my files: as they were");
await page.close();

await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);

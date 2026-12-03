import {
  findByPath,
  findWorkspaceNodeForFile,
  getAllFilePaths,
  getEffectiveWorkspaceMode,
  getWorkspaceForFile,
} from "./tree";
import type { FileTreeNode } from "./types";

/**
 * What the editor tells about the includes (C, `#include "…"`) and imports
 * (Python) of a file:
 * - a target Mopsa does not find: from its output (a C parse error, a
 *   Python warning), and for Python also from the files, since Mopsa may
 *   stop before saying it (it runs out of memory in a C+Python workspace);
 * - in a file outside any workspace, analysed on its own, a target among
 *   the visitor's files: to put in a workspace with it.
 * Python modules are looked up as Mopsa does: in its stubs, then from the
 * analysis directory (the workspace, else the root), then in the C modules
 * of a C+Python workspace.
 */

export interface ImportNote {
  line: number;
  startColumn: number;
  endColumn: number;
  message: string;
  notFound: boolean;
  /** Tree paths to put in a workspace with the file, all beside it. */
  together: string[];
}

export interface MopsaOutput {
  /** The text Mopsa printed before its JSON (warnings). */
  warnings: string;
  /** The exception of a failed analysis. */
  error: string | null;
}

interface Target {
  name: string;
  line: number;
  startColumn: number;
  endColumn: number;
}

const dirOf = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const baseOf = (p: string) => p.slice(p.lastIndexOf("/") + 1);
const join = (dir: string, p: string) => (dir ? `${dir}/${p}` : p);

function normalize(path: string): string | null {
  const out: string[] = [];
  for (const part of path.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (!out.length) return null;
      out.pop();
    } else out.push(part);
  }
  return out.join("/");
}

// The lines of a text, its comments blanked
function codeLines(text: string, lang: "c" | "python"): string[] {
  if (lang === "python") return text.split("\n").map((l) => l.replace(/#.*/, ""));
  let inComment = false;
  return text.split("\n").map((line) => {
    let out = "";
    for (let i = 0; i < line.length; i++) {
      if (inComment) {
        if (line.startsWith("*/", i)) {
          inComment = false;
          i++;
        }
        out += " ";
      } else if (line.startsWith("/*", i)) {
        inComment = true;
        out += " ";
        i++;
      } else if (line.startsWith("//", i)) break;
      else out += line[i];
    }
    return out;
  });
}

export function cIncludes(text: string): Target[] {
  const out: Target[] = [];
  codeLines(text, "c").forEach((l, i) => {
    const m = /^(\s*#\s*include\s*)"([^"]+)"/.exec(l);
    if (m)
      out.push({
        name: m[2],
        line: i + 1,
        startColumn: m[1].length + 1,
        endColumn: m[1].length + m[2].length + 3,
      });
  });
  return out;
}

export function pythonImports(text: string): Target[] {
  const out: Target[] = [];
  codeLines(text, "python").forEach((l, i) => {
    const from = /^(\s*from\s+)([\w.]+)\s+import\b/.exec(l);
    if (from) {
      if (!from[2].startsWith("."))
        out.push({
          name: from[2],
          line: i + 1,
          startColumn: from[1].length + 1,
          endColumn: from[1].length + from[2].length + 1,
        });
      return;
    }
    const imp = /^(\s*import\s+)(.+)$/.exec(l);
    if (!imp) return;
    let at = imp[1].length;
    for (const part of imp[2].split(",")) {
      const m = /^(\s*)([\w.]+)/.exec(part);
      if (m)
        out.push({
          name: m[2],
          line: i + 1,
          startColumn: at + m[1].length + 1,
          endColumn: at + m[1].length + m[2].length + 1,
        });
      at += part.length + 1;
    }
  });
  return out;
}

function inStubs(stubs: unknownFolder | undefined, path: string): boolean {
  let level: string | unknownFolder | undefined = stubs;
  for (const part of path.split("/")) {
    if (!level || typeof level === "string") return false;
    level = level[part];
  }
  return typeof level === "string";
}

// Mopsa's paths: absolute, or relative to the analysis directory
function treePath(file: string, workDir: string): string {
  const clean = file.replace(/^\.\//, "");
  return clean.startsWith("/") ? clean.slice(1) : join(workDir, clean);
}

export interface Missing {
  path: string;
  line: number;
  startColumn: number;
  endColumn: number;
  name: string;
  said: string;
}

/** The includes and modules Mopsa's output says it did not find. */
export function missingInOutput(output: MopsaOutput, workDir: string): Missing[] {
  const out: Missing[] = [];
  for (const m of (output.error ?? "").matchAll(/^(.+?):(\d+):(\d+): '(.+)' file not found$/gm))
    out.push({
      path: treePath(m[1], workDir),
      line: +m[2],
      startColumn: +m[3],
      endColumn: +m[3] + m[4].length + 2,
      name: m[4],
      said: `'${m[4]}' file not found`,
    });
  for (const m of output.warnings.matchAll(
    /^(.+?):(\d+)\.(\d+)-(?:\d+\.)?(\d+): warning: (module (\S+) not found)/gm,
  ))
    out.push({
      path: treePath(m[1], workDir),
      line: +m[2],
      startColumn: +m[3] + 1,
      endColumn: +m[4] + 1,
      name: m[6].replace(/\//g, "."),
      said: m[5],
    });
  return out;
}

export function importNotes(args: {
  path: string;
  text: string;
  tree: FileTreeNode[];
  read: (path: string) => string;
  pythonStubs: unknownFolder | undefined;
  output: MopsaOutput;
}): ImportNote[] {
  const { path, text, tree, read, pythonStubs, output } = args;
  const ext = path.split(".").pop() ?? "";
  const lang = ext === "c" || ext === "h" ? "c" : ext === "py" ? "python" : null;
  const node = findByPath(tree, path);
  if (!lang || !node) return [];
  const workspace = findWorkspaceNodeForFile(tree, node.id);
  const files = getAllFilePaths(tree).map((f) => f.path);
  const has = new Set(files);
  const wsPath = getWorkspaceForFile(tree, node.id);
  const dir = dirOf(path);
  const beside = (p: string) => dirOf(p) === dir;
  const notes: ImportNote[] = [];
  const missing = missingInOutput(output, wsPath ?? "").filter((m) => m.path === path);
  const missingAt = (line: number) => missing.find((m) => m.line === line);

  const notFound = (t: Target, said: string, more = "", together: string[] = []) =>
    notes.push({
      line: t.line,
      startColumn: t.startColumn,
      endColumn: t.endColumn,
      message: `Not found: ${t.name}. ${said}.${more}`,
      notFound: true,
      together,
    });
  const hint = (t: Target, message: string, together: string[]) =>
    notes.push({
      line: t.line,
      startColumn: t.startColumn,
      endColumn: t.endColumn,
      message,
      notFound: false,
      together: together.every(beside) ? together : [],
    });

  if (lang === "c") {
    for (const t of cIncludes(text)) {
      const said = missingAt(t.line);
      if (said) {
        notFound(t, `Mopsa: ${said.said}`);
        continue;
      }
      if (workspace) continue;
      const header = normalize(join(dir, t.name));
      if (!header || !has.has(header)) continue;
      const source = header.replace(/\.h$/, ".c");
      const c = source !== header && source !== path && has.has(source) ? source : null;
      hint(
        t,
        c
          ? `Analysed on its own: ${baseOf(header)} is read, but ${baseOf(c)} is not. ` +
              `Put this file in a workspace with ${baseOf(c)} to analyse them together.`
          : `Analysed on its own: ${baseOf(header)} is read, but no other .c file is. ` +
              `Put this file in a workspace for a multi-file analysis.`,
        c ? [header, c] : [header],
      );
    }
  } else {
    const multilanguage =
      workspace !== null && getEffectiveWorkspaceMode(workspace) === "multilanguage";
    const cModules = multilanguage
      ? files.filter((f) => wsPath !== null && f.startsWith(`${wsPath}/`) && f.endsWith(".c"))
      : [];
    const definesModule = (name: string) =>
      cModules.some((f) => {
        try {
          return new RegExp(`\\bPyInit_${name}\\b`).test(read(f));
        } catch {
          return false;
        }
      });
    for (const t of pythonImports(text)) {
      const rel = t.name.replace(/\./g, "/");
      if (inStubs(pythonStubs, `${rel}.py`) || inStubs(pythonStubs, `typeshed/${rel}.pyi`))
        continue;
      const local = [`${rel}.py`, `${rel}/__init__.py`]
        .map((p) => join(wsPath ?? "", p))
        .find((p) => has.has(p));
      const said = missingAt(t.line)?.said;
      if (said || (!local && !definesModule(t.name))) {
        const elsewhere = files.find(
          (f) =>
            f !== path &&
            (f.endsWith(`/${rel}.py`) || f === `${rel}.py` || f.endsWith(`/${rel}/__init__.py`)),
        );
        notFound(
          t,
          said
            ? `Mopsa: ${said}`
            : `Mopsa looks for ${rel}.py and ${rel}/__init__.py ${wsPath ? `in ${wsPath}/` : "at the root"}, and in its stubs`,
          elsewhere && !workspace
            ? ` Outside a workspace, modules are looked up at the root: put this file in a workspace with ${elsewhere} to analyse them together.`
            : "",
          elsewhere && !workspace ? [elsewhere] : [],
        );
        continue;
      }
      if (workspace || !local) continue;
      hint(
        t,
        `In no workspace: put this file in a workspace with ${baseOf(local)} to analyse them together. ` +
          `(Mopsa finds ${baseOf(local)} at the root, but the root is not meant for multi-file analyses.)`,
        [local],
      );
    }
  }

  for (const m of missing)
    if (!notes.some((n) => n.line === m.line))
      notes.push({
        line: m.line,
        startColumn: m.startColumn,
        endColumn: Math.max(m.endColumn, m.startColumn + 1),
        message: `Not found: ${m.name}. Mopsa: ${m.said}.`,
        notFound: true,
        together: [],
      });
  return notes.sort((a, b) => a.line - b.line);
}

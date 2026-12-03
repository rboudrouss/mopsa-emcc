import type * as Monaco from "monaco-editor";
import { useEffect, useMemo, useRef } from "react";
import { importNotes, type ImportNote } from "../imports";
import { readFile } from "../mopsa-client";
import { useAppStore } from "../store";
import { getNodePath } from "../tree";

/** The notes on the open file's includes and imports (lib/imports.ts). */
export function useImportNotes(): ImportNote[] {
  const code = useAppStore((s) => s.code);
  const fileTree = useAppStore((s) => s.fileTree);
  const activeFile = useAppStore((s) => s.activeFile);
  const presets = useAppStore((s) => s.presets);
  const warnings = useAppStore((s) => s.warnings);
  const error = useAppStore((s) => s.analysisError);
  return useMemo(() => {
    const path = activeFile && getNodePath(fileTree, activeFile);
    if (!path) return [];
    return importNotes({
      path,
      text: code,
      tree: fileTree,
      read: (p) => readFile("/" + p),
      pythonStubs: presets?.stubs.python,
      output: { warnings, error },
    });
  }, [code, fileTree, activeFile, presets, warnings, error]);
}

const OWNER = "mopsa-imports";

const names = (paths: string[]) => {
  const n = paths.map((p) => p.slice(p.lastIndexOf("/") + 1));
  return n.length === 1 ? n[0] : `${n.slice(0, -1).join(", ")} and ${n.at(-1)}`;
};

// (one provider for every editor: the notes of the one shown, the command
// that groups the files)
let shown: {
  uri: string;
  path: string;
  notes: ImportNote[];
  command: string | null;
} | null = null;
let provided = false;

function provideActions(monaco: typeof Monaco) {
  if (provided) return;
  provided = true;
  monaco.languages.registerCodeActionProvider(["c", "python"], {
    provideCodeActions(model, range, context) {
      const actions: Monaco.languages.CodeAction[] = [];
      if (shown && shown.command && model.uri.toString() === shown.uri)
        for (const n of shown.notes) {
          if (!n.together.length) continue;
          if (n.line < range.startLineNumber || n.line > range.endLineNumber) continue;
          const files = [shown.path, ...n.together];
          const title = `Put ${names(files)} in a new workspace`;
          actions.push({
            title,
            kind: "quickfix",
            isPreferred: true,
            diagnostics: context.markers.filter(
              (m) =>
                m.source === (n.notFound ? "Mopsa" : "workspace") && m.startLineNumber === n.line,
            ),
            command: { id: shown.command, title, arguments: [files] },
          });
        }
      return { actions, dispose() {} };
    },
  });
}

/** The notes as orange marks in the editor, with a quick fix that groups the files. */
export function useImportMarkers(
  editorRef: React.RefObject<Monaco.editor.IStandaloneCodeEditor | null>,
  monacoRef: React.RefObject<typeof Monaco | null>,
  mountKey: number,
  notes: ImportNote[],
) {
  const activeFile = useAppStore((s) => s.activeFile);
  const fileTree = useAppStore((s) => s.fileTree);
  const path = (activeFile && getNodePath(fileTree, activeFile)) || "";
  const command = useRef<string | null>(null);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    command.current = editor.addCommand(0, (_: unknown, files: string[]) => {
      useAppStore.getState().groupInWorkspace(files);
    });
  }, [editorRef, mountKey]);

  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    const model = editor?.getModel();
    if (!editor || !monaco || !model) return;
    provideActions(monaco);
    shown = {
      uri: model.uri.toString(),
      path,
      notes,
      command: command.current,
    };
    monaco.editor.setModelMarkers(
      model,
      OWNER,
      notes.map((n) => ({
        severity: monaco.MarkerSeverity.Warning,
        message: n.message,
        source: n.notFound ? "Mopsa" : "workspace",
        startLineNumber: n.line,
        startColumn: n.startColumn,
        endLineNumber: n.line,
        endColumn: n.endColumn,
      })),
    );
    return () => monaco.editor.setModelMarkers(model, OWNER, []);
  }, [editorRef, monacoRef, mountKey, notes, path]);
}

import type * as Monaco from "monaco-editor";
import { useEffect, useRef } from "react";
import { useAlarms, useAlarmSelection } from "../alarms";
import { inFile } from "../index";

/** Marks the line of the selected alarm in the editor. */
export function useAlarmMarks(
  editorRef: React.RefObject<Monaco.editor.IStandaloneCodeEditor | null>,
  codeFilePath: string,
  mountKey: number,
) {
  const { alarms } = useAlarms();
  const selected = useAlarmSelection((s) => s.selected);
  const collectionRef =
    useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const line = (n: number) => ({
      startLineNumber: n,
      startColumn: 1,
      endLineNumber: n,
      endColumn: 1,
    });
    const decorations: Monaco.editor.IModelDeltaDecoration[] = [];
    for (const a of alarms) {
      if (!inFile(a.file, codeFilePath)) continue;
      if (a.id === selected)
        decorations.push({
          range: line(a.line),
          options: { isWholeLine: true, className: "mopsa-selected-alarm-line" },
        });
    }
    collectionRef.current?.clear();
    collectionRef.current = editor.createDecorationsCollection(decorations);
  }, [alarms, selected, codeFilePath, editorRef, mountKey]);
}

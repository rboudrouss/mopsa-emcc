import type * as Monaco from "monaco-editor";
import { useEffect, useRef } from "react";
import { useAlarms, useAlarmSelection } from "../alarms";
import { inFile } from "../index";

/** Marks of the editor for the alarms: a green bar in the margin where an
 *  alarm is gone, and the line of the selected alarm. */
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
      if (a.status === "gone")
        decorations.push({
          range: line(a.line),
          options: {
            linesDecorationsClassName: "mopsa-gone-line",
            hoverMessage: {
              value: `**✓ Gone: ${a.title}**\n\nReported by the run compared with, not by this one.`,
            },
            minimap: { color: "#22c55e", position: 1 },
          },
        });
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

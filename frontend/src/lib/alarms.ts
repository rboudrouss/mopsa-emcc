import { useMemo } from "react";
import { create } from "zustand";
import type { CheckItem } from "./types";
import { useAppStore } from "./store";
import { revealInEditor } from "./editor-nav";
import { inFile } from "./index";

/** The alarms of the last run, as listed by the checks of the results panel
 *  and the strip under the code. */
export interface Alarm {
  /** `c<index in the checks>`. */
  id: string;
  title: string;
  kind: "warning" | "error";
  file: string;
  line: number;
  messages: string;
  check: CheckItem;
}

export function useAlarms(): { alarms: Alarm[] } {
  const checks = useAppStore((s) => s.checks);
  return useMemo(() => {
    const alarms: Alarm[] = [];
    checks.forEach((c, i) => {
      const start = c.range.start;
      if (!start || (c.kind !== "warning" && c.kind !== "error")) return;
      alarms.push({
        id: `c${i}`,
        title: c.title,
        kind: c.kind,
        file: start.file,
        line: start.line,
        messages: c.messages,
        check: c,
      });
    });
    return { alarms };
  }, [checks]);
}

/** The alarm selected in the checks or in the strip, shown in both. */
export const useAlarmSelection = create<{
  selected: string | null;
  /** Bumped when an alarm is opened: the mobile layout shows the code. */
  opened: number;
  select: (id: string | null) => void;
}>((set) => ({
  selected: null,
  opened: 0,
  select: (id) => set({ selected: id }),
}));

useAppStore.subscribe((s, prev) => {
  if (s.checks !== prev.checks) useAlarmSelection.getState().select(null);
});

/** Selects `alarm` and reveals its line, in its file. From the strip of
 *  `viaFile`, reveals instead the call in that file that leads to it. */
export function openAlarm(alarm: Alarm, viaFile?: string) {
  useAlarmSelection.setState((s) => ({ selected: alarm.id, opened: s.opened + 1 }));
  if (!viaFile || inFile(alarm.file, viaFile))
    return revealInEditor(alarm.file, alarm.line);
  const site = alarm.check.callstack.find(
    (f) => f.range?.start && inFile(f.range.start.file, viaFile),
  )?.range.start;
  revealInEditor(site ? null : alarm.file, site ? site.line : alarm.line);
}

/** Whether the strip under the code lists `alarm` with `codeFilePath` open. */
export function inStrip(alarm: Alarm, codeFilePath: string): boolean {
  if (inFile(alarm.file, codeFilePath)) return true;
  return (
    alarm.check.callstack.some(
      (f) => f.range?.start && inFile(f.range.start.file, codeFilePath),
    ) ?? false
  );
}

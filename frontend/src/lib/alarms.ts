import { useMemo } from "react";
import { create } from "zustand";
import type { CheckItem } from "./types";
import { useAppStore } from "./store";
import { diffRuns, useRunCompare, type RunSnapshot } from "./run-compare";
import { revealInEditor } from "./editor-nav";
import { inFile } from "./index";

/**
 * The alarms of the last run, as listed by the checks of the results panel
 * and the strip under the code, with what changed against the baseline run:
 * the new ones, and the gone ones, kept to be seen.
 */
export interface Alarm {
  /** `c<index in the checks>`, or `g<index in the gone ones>`. */
  id: string;
  title: string;
  kind: "warning" | "error";
  file: string;
  line: number;
  messages: string;
  status: "new" | "gone" | null;
  /** Null for a gone alarm. */
  check: CheckItem | null;
}

export interface Comparison {
  baseline: RunSnapshot;
  last: RunSnapshot;
  pinned: boolean;
  added: number;
  removed: number;
}

export function useAlarms(): { alarms: Alarm[]; comparison: Comparison | null } {
  const checks = useAppStore((s) => s.checks);
  const last = useRunCompare((s) => s.last);
  const baseline = useRunCompare((s) => s.baseline);
  const pinned = useRunCompare((s) => s.pinned);
  return useMemo(() => {
    const comparable =
      last !== null &&
      baseline !== null &&
      baseline !== last &&
      baseline.scope === last.scope &&
      last.checks === checks;
    const diff = comparable ? diffRuns(baseline, last) : null;
    const added = new Set(diff?.added.map((a) => a.index));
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
        status: added.has(i) ? "new" : null,
        check: c,
      });
    });
    diff?.removed.forEach((a, i) =>
      alarms.push({
        id: `g${i}`,
        title: a.title,
        kind: a.kind === "error" ? "error" : "warning",
        file: a.file,
        line: a.line,
        messages: a.messages,
        status: "gone",
        check: null,
      }),
    );
    const comparison =
      comparable && diff
        ? {
            baseline: baseline!,
            last: last!,
            pinned,
            added: diff.added.length,
            removed: diff.removed.length,
          }
        : null;
    return { alarms, comparison };
  }, [checks, last, baseline, pinned]);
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
  const site = alarm.check?.callstack.find(
    (f) => f.range?.start && inFile(f.range.start.file, viaFile),
  )?.range.start;
  revealInEditor(site ? null : alarm.file, site ? site.line : alarm.line);
}

/** Whether the strip under the code lists `alarm` with `codeFilePath` open. */
export function inStrip(alarm: Alarm, codeFilePath: string): boolean {
  if (inFile(alarm.file, codeFilePath)) return true;
  return (
    alarm.check?.callstack.some(
      (f) => f.range?.start && inFile(f.range.start.file, codeFilePath),
    ) ?? false
  );
}

import { PinIcon, PinOffIcon } from "lucide-react";
import { useRunCompare } from "@/lib/run-compare";
import { useAlarms } from "@/lib/alarms";
import { settingsChanges } from "@/lib/run-changes";


/** Pins the last run as the baseline of the comparison, or unpins it. */
export function PinBaselineButton() {
  const pinned = useRunCompare((s) => s.pinned);
  const hasRun = useRunCompare((s) => s.last !== null);
  const pin = useRunCompare((s) => s.pin);
  const unpin = useRunCompare((s) => s.unpin);
  if (!hasRun && !pinned) return null;
  return (
    <button
      onClick={pinned ? unpin : pin}
      title={
        pinned
          ? "Compare with the previous run"
          : "Pin this run and compare the next ones with it"
      }
      style={{
        display: "flex",
        alignItems: "center",
        gap: 4,
        background: "none",
        border: "none",
        padding: 0,
        cursor: "pointer",
        fontSize: 11,
        color: pinned ? "var(--color-accent)" : "var(--text-muted)",
      }}
    >
      {pinned ? <PinOffIcon size={11} /> : <PinIcon size={11} />}
      {pinned ? "Unpin" : "Pin as baseline"}
    </button>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

const secs = (t: number) => `${t.toFixed(2)} s`;

/**
 * What changed since the run compared with: its settings, then its results,
 * each only when it changed. Hidden when nothing changed, unless a run is
 * pinned.
 */
export function CompareLine() {
  const { comparison } = useAlarms();
  const pinned = useRunCompare((s) => s.pinned);
  const pinnedThis = useRunCompare((s) => s.pinned && s.baseline === s.last);
  if (!comparison) {
    if (!pinnedThis) return null;
    return (
      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
        Pinned. The next runs are compared with this one.
      </div>
    );
  }
  const { baseline, last, added, removed } = comparison;
  const settings = settingsChanges(baseline.settings, last.settings);
  const safeChanged = last.safe !== baseline.safe || last.total !== baseline.total;
  const resultsChanged = safeChanged || added > 0 || removed > 0;
  if (!pinned && !resultsChanged && settings.length === 0) return null;

  const was = baseline.time;
  const now = last.time;
  const timeChanged =
    was !== null && now !== null && Math.abs(now - was) >= 0.1 && Math.abs(now - was) / was >= 0.25;
  const results = [
    removed > 0 && (
      <span key="gone" style={{ color: "#22c55e" }}>
        {plural(removed, "alarm")} gone.
      </span>
    ),
    added > 0 && (
      <span key="new" style={{ color: "#f87171" }}>
        {added} new alarm{added > 1 ? "s" : ""}.
      </span>
    ),
    !resultsChanged && <span key="same">Same results.</span>,
    safeChanged && (
      <span key="safe">
        {last.safe} of {plural(last.total, "check")} safe, was {baseline.safe}
        {baseline.total !== last.total && ` of ${baseline.total}`}.
      </span>
    ),
    timeChanged && (
      <span key="time">
        {secs(now!)}, was {secs(was!)}.
      </span>
    ),
  ].filter(Boolean);

  return (
    <div
      data-compare
      style={{ display: "flex", flexDirection: "column", gap: 2, fontSize: 11, color: "var(--text-muted)" }}
    >
      <span>Since the {pinned ? "pinned" : "previous"} run</span>
      {settings.length > 0 && <span style={{ color: "var(--text-primary)" }}>{settings.join(" ")}</span>}
      <span style={{ display: "flex", flexWrap: "wrap", gap: "0 6px" }}>{results}</span>
    </div>
  );
}

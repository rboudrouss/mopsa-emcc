import { PinIcon, PinOffIcon } from "lucide-react";
import { useRunCompare } from "@/lib/run-compare";
import { useAlarms } from "@/lib/alarms";

const MONO = "'JetBrains Mono', monospace";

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
          ? "Compare with the previous run again"
          : "Pin this run: the next runs are compared with it (e.g. another config)"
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

/**
 * What changed since the run compared with, over the checks: the alarms
 * gone and new, the safe checks, the time. Hidden when nothing changed,
 * unless a run is pinned.
 */
export function CompareLine() {
  const { comparison } = useAlarms();
  const pinned = useRunCompare((s) => s.pinned);
  const pinnedThis = useRunCompare((s) => s.pinned && s.baseline === s.last);
  if (!comparison) {
    if (!pinnedThis) return null;
    return (
      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
        Pinned: the next runs are compared with this one.
      </div>
    );
  }
  const { baseline, last, added, removed } = comparison;
  const dSafe = last.safe - baseline.safe;
  const sameSel = dSafe === 0 && baseline.total === last.total;
  if (!pinned && sameSel && added === 0 && removed === 0) return null;
  const alarms = (n: number) => `${n} alarm${n > 1 ? "s" : ""}`;

  return (
    <div
      data-compare
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 2,
        fontSize: 11,
        color: "var(--text-muted)",
      }}
    >
      <span>
        vs {pinned ? "pinned" : "previous"} run{" "}
        <span style={{ fontFamily: MONO }}>{baseline.label}</span>
        {baseline.label !== last.label && (
          <>
            {" → "}
            <span style={{ fontFamily: MONO }}>{last.label}</span>
          </>
        )}
      </span>
      <span style={{ display: "flex", flexWrap: "wrap", gap: "0 10px" }}>
        {removed > 0 && (
          <span style={{ color: "#22c55e", fontWeight: 600 }}>
            −{alarms(removed)}
          </span>
        )}
        {added > 0 && (
          <span style={{ color: "#f87171", fontWeight: 600 }}>
            +{alarms(added)}
          </span>
        )}
        {added === 0 && removed === 0 && <span>same alarms</span>}
        <span>
          safe {baseline.safe}/{baseline.total} → {last.safe}/{last.total}
          {dSafe !== 0 && (
            <span style={{ color: dSafe > 0 ? "#22c55e" : "#f87171" }}>
              {" "}
              ({dSafe > 0 ? "+" : ""}
              {dSafe})
            </span>
          )}
        </span>
        {baseline.time !== null && last.time !== null && (
          <span>
            {baseline.time.toFixed(2)}s → {last.time.toFixed(2)}s
          </span>
        )}
      </span>
    </div>
  );
}

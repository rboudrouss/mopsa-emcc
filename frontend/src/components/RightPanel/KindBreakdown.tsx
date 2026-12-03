import { useEffect, useRef, useState } from "react";
import { ChevronRightIcon } from "lucide-react";
import type { CheckItem } from "@/lib/types";
import { openAlarm, useAlarms, useAlarmSelection, type Alarm } from "@/lib/alarms";
import { useEditorNav } from "@/lib/editor-nav";
import { IssueBadge } from "@/components/ui/IssueBadge";
import { AlarmStatusBadge } from "@/components/ui/AlarmStatusBadge";

const MONO = "'JetBrains Mono', monospace";

interface Group {
  title: string;
  safe: number;
  warn: number;
  error: number;
  alarms: Alarm[];
}

function groupChecks(checks: CheckItem[], alarms: Alarm[]): Group[] {
  const groups = new Map<string, Group>();
  const group = (title: string) => {
    let g = groups.get(title);
    if (!g) {
      g = { title, safe: 0, warn: 0, error: 0, alarms: [] };
      groups.set(title, g);
    }
    return g;
  };
  for (const c of checks) {
    const g = group(c.title);
    if (c.kind === "safe") g.safe++;
    else if (c.kind === "warning") g.warn++;
    else if (c.kind === "error") g.error++;
  }
  for (const a of alarms) group(a.title).alarms.push(a);
  for (const g of groups.values())
    g.alarms.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  const weight = (g: Group) => g.warn + g.error + g.alarms.length / 1000;
  return [...groups.values()].sort((a, b) => weight(b) - weight(a));
}

/**
 * The checks by title, each with its counts and a bar, unfolding into its
 * alarms (all files, with the new and gone ones) and a way to show its
 * safe checks in the code.
 */
export function KindBreakdown({ checks }: { checks: CheckItem[] }) {
  const { alarms } = useAlarms();
  const selected = useAlarmSelection((s) => s.selected);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());

  const selectedTitle = alarms.find((a) => a.id === selected)?.title;
  useEffect(() => {
    if (selectedTitle)
      setOpen((o) => (o.has(selectedTitle) ? o : new Set(o).add(selectedTitle)));
  }, [selectedTitle, selected]);

  const groups = groupChecks(checks, alarms);
  if (groups.length === 0) return null;

  const toggle = (title: string) =>
    setOpen((o) => {
      const next = new Set(o);
      if (!next.delete(title)) next.add(title);
      return next;
    });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {groups.map((g) => (
        <CheckGroup
          key={g.title}
          group={g}
          open={open.has(g.title)}
          onToggle={() => toggle(g.title)}
          selected={selected}
        />
      ))}
    </div>
  );
}

function CheckGroup({
  group,
  open,
  onToggle,
  selected,
}: {
  group: Group;
  open: boolean;
  onToggle: () => void;
  selected: string | null;
}) {
  const { title, safe, warn, error, alarms } = group;
  const total = safe + warn + error;
  const pct = (n: number) => (total ? (n / total) * 100 : 0);
  const added = alarms.filter((a) => a.status === "new").length;
  const removed = alarms.filter((a) => a.status === "gone").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <button
        data-check-title={title}
        aria-expanded={open}
        onClick={onToggle}
        title={open ? "Hide alarms" : "Show alarms"}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          padding: 0,
          background: "none",
          border: "none",
          cursor: "pointer",
          textAlign: "left",
          minHeight: 20,
        }}
      >
        <ChevronRightIcon
          size={11}
          style={{
            flexShrink: 0,
            color: "var(--text-muted)",
            transform: open ? "rotate(90deg)" : "none",
            transition: "transform 120ms",
          }}
        />
        <span
          style={{
            flex: 1,
            fontSize: 11,
            color: "var(--text-secondary)",
            fontFamily: MONO,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {title}
        </span>
        <span style={{ fontSize: 11, display: "flex", gap: 4, flexShrink: 0 }}>
          {error > 0 && (
            <span style={{ color: "#f87171", fontWeight: 600 }}>✕{error}</span>
          )}
          {warn > 0 && (
            <span style={{ color: "#f5b544", fontWeight: 600 }}>⚠{warn}</span>
          )}
          {safe > 0 && <span style={{ color: "#4ade80" }}>✓{safe}</span>}
          {removed > 0 && (
            <Delta
              text={`−${removed}`}
              title="Alarms gone since the previous or pinned run"
              color="#22c55e"
            />
          )}
          {added > 0 && (
            <Delta
              text={`+${added}`}
              title="New alarms since the previous or pinned run"
              color="#f87171"
            />
          )}
        </span>
      </button>
      <div
        style={{
          height: 4,
          borderRadius: 2,
          background: "var(--bg-elevated)",
          overflow: "hidden",
          display: "flex",
        }}
      >
        <div style={{ width: `${pct(safe)}%`, background: "#4ade80" }} />
        <div style={{ width: `${pct(warn)}%`, background: "#f5b544" }} />
        <div style={{ width: `${pct(error)}%`, background: "#f87171" }} />
      </div>
      {open && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 2,
            margin: "4px 0 6px",
          }}
        >
          {alarms.map((a) => (
            <AlarmRow key={a.id} alarm={a} selected={a.id === selected} />
          ))}
          {safe > 0 && <SafeRow count={safe} />}
        </div>
      )}
    </div>
  );
}

function Delta({ text, title, color }: { text: string; title: string; color: string }) {
  return (
    <span
      title={title}
      style={{
        color,
        fontWeight: 600,
        padding: "0 4px",
        borderRadius: 4,
        background: `color-mix(in srgb, ${color} 15%, transparent)`,
      }}
    >
      {text}
    </span>
  );
}

const ROW_COLOR = { error: "#f87171", warning: "#f5b544", gone: "#22c55e" };

function AlarmRow({ alarm, selected }: { alarm: Alarm; selected: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  const gone = alarm.status === "gone";
  const color = gone ? ROW_COLOR.gone : ROW_COLOR[alarm.kind];
  const file = alarm.file.split("/").pop() ?? alarm.file;

  return (
    <button
      ref={ref}
      data-alarm={alarm.id}
      data-where={`${file}:${alarm.line}`}
      data-selected={selected}
      data-status={alarm.status ?? undefined}
      onClick={() => openAlarm(alarm)}
      title={gone ? "Gone since the previous or pinned run. Show where it was" : "Show in editor"}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 2,
        padding: "5px 8px",
        textAlign: "left",
        cursor: "pointer",
        border: "none",
        borderLeft: `2px solid ${color}`,
        borderRadius: "0 4px 4px 0",
        outline: selected ? `1px solid ${color}` : "none",
        outlineOffset: -1,
        background: `color-mix(in srgb, ${color} ${selected ? 14 : 5}%, transparent)`,
        fontSize: 11,
      }}
    >
      <span style={{ display: "flex", alignItems: "center", gap: 6, width: "100%" }}>
        <span style={{ fontFamily: MONO, color: "var(--color-accent)" }}>
          {file}:{alarm.line}
        </span>
        {gone ? <AlarmStatusBadge status="gone" /> : <IssueBadge kind={alarm.kind} />}
        {alarm.status === "new" && <AlarmStatusBadge status="new" />}
      </span>
      {alarm.messages && (
        <span
          style={{
            color: gone ? "var(--text-muted)" : "var(--text-secondary)",
            textDecoration: gone ? "line-through" : "none",
            wordBreak: "break-word",
            display: "-webkit-box",
            WebkitLineClamp: selected ? undefined : 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {alarm.messages}
        </span>
      )}
    </button>
  );
}

function SafeRow({ count }: { count: number }) {
  const showSafe = useEditorNav((s) => s.showSafe);
  const setShowSafe = useEditorNav((s) => s.setShowSafe);
  return (
    <div style={{ fontSize: 11, color: "var(--text-muted)", padding: "3px 8px" }}>
      {count} proved safe ·{" "}
      <button
        data-show-safe
        onClick={() => setShowSafe(!showSafe)}
        style={{
          padding: 0,
          background: "none",
          border: "none",
          cursor: "pointer",
          fontSize: 11,
          color: "var(--color-accent)",
          textDecoration: "underline",
        }}
      >
        {showSafe ? "hide in editor" : "show in editor"}
      </button>
    </div>
  );
}

import { useEffect, useRef } from "react";
import type { Alarm } from "@/lib/alarms";
import { inFile } from "@/lib/index";
import { IssueBadge } from "./IssueBadge";
import { AlarmStatusBadge } from "./AlarmStatusBadge";

interface IssueCardProps {
  alarm: Alarm;
  index: number;
  codeFilePath?: string;
  selected?: boolean;
  onClick?: () => void;
}

const KIND_COLOR: Record<
  string,
  { border: string; bg: string; bgHover: string }
> = {
  error: {
    border: "#f87171",
    bg: "rgba(248,113,113,.04)",
    bgHover: "rgba(248,113,113,.08)",
  },
  warning: {
    border: "#f5b544",
    bg: "rgba(245,181,68,.04)",
    bgHover: "rgba(245,181,68,.08)",
  },
  safe: {
    border: "#4ade80",
    bg: "rgba(74,222,128,.04)",
    bgHover: "rgba(74,222,128,.08)",
  },
  info: {
    border: "#60a5fa",
    bg: "rgba(96,165,250,.04)",
    bgHover: "rgba(96,165,250,.08)",
  },
};

export function IssueCard({
  alarm,
  index,
  codeFilePath,
  selected = false,
  onClick,
}: IssueCardProps) {
  const filename = alarm.file.split("/").pop() ?? alarm.file;
  const location = `${filename}:${alarm.line}`;
  const gone = alarm.status === "gone";
  const color = gone ? KIND_COLOR.safe : KIND_COLOR[alarm.kind];
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  const isCrossFile = codeFilePath && !inFile(alarm.file, codeFilePath);

  // Callstack frames that are in the current file (the call sites)
  const localFrames =
    codeFilePath && alarm.check
      ? alarm.check.callstack.filter(
          (f) => f.range?.start && inFile(f.range.start.file, codeFilePath),
        )
      : [];
  const background = selected ? color.bgHover : color.bg;

  return (
    <div
      ref={ref}
      data-alarm={alarm.id}
      data-where={location}
      data-selected={selected}
      data-status={alarm.status ?? undefined}
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 8,
        padding: "8px 12px",
        borderLeft: `2px solid ${color.border}`,
        background,
        outline: selected ? `1px solid ${color.border}` : "none",
        outlineOffset: -1,
        borderRadius: "0 4px 4px 0",
        cursor: onClick ? "pointer" : "default",
        transition: "background 120ms",
      }}
      onMouseEnter={(e) => {
        if (onClick)
          (e.currentTarget as HTMLDivElement).style.background = color.bgHover;
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.background = background;
      }}
    >
      <span
        style={{
          color: "var(--text-muted)",
          fontSize: 12,
          flexShrink: 0,
          paddingTop: 1,
        }}
      >
        #{index + 1}
      </span>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 2,
          minWidth: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            flexWrap: "wrap",
          }}
        >
          <span
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 11,
              color: "var(--text-secondary)",
            }}
          >
            {location}
          </span>
          {gone ? <AlarmStatusBadge status="gone" /> : <IssueBadge kind={alarm.kind} />}
          {alarm.status === "new" && <AlarmStatusBadge status="new" />}
          <span
            style={{
              fontSize: 12,
              color: gone ? "var(--text-muted)" : "var(--text-primary)",
              textDecoration: gone ? "line-through" : "none",
              fontWeight: 500,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {alarm.title}
          </span>
        </div>
        {alarm.messages && !gone && (
          <span
            style={{
              fontSize: 11,
              color: "var(--text-muted)",
              wordBreak: "break-all",
            }}
          >
            {alarm.messages}
          </span>
        )}
        {isCrossFile && localFrames.length > 0 && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 1,
              marginTop: 2,
            }}
          >
            {localFrames.map((f, i) => (
              <span
                key={i}
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 10,
                  color: "var(--text-muted)",
                }}
              >
                {"↳ "}
                <span style={{ color: "var(--text-secondary)" }}>
                  {f.function}
                </span>
                {f.range?.start && ` :${f.range.start.line}`}
                {" → "}
                <span style={{ color: color.border }}>
                  {location}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

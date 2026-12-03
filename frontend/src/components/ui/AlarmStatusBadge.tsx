const STATUS_STYLES = {
  new: {
    bg: "rgba(248,113,113,.15)",
    color: "#f87171",
    label: "new",
    title: "Not in the previous or pinned run",
  },
  gone: {
    bg: "rgba(74,222,128,.15)",
    color: "#22c55e",
    label: "gone",
    title: "In the previous or pinned run, not in this one",
  },
};

/** What became of an alarm since the previous or pinned run. */
export function AlarmStatusBadge({ status }: { status: "new" | "gone" }) {
  const s = STATUS_STYLES[status];
  return (
    <span
      title={s.title}
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "1px 6px",
        borderRadius: 4,
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: "0.04em",
        textTransform: "uppercase",
        background: s.bg,
        color: s.color,
        fontFamily: "'Inter', sans-serif",
        flexShrink: 0,
      }}
    >
      {s.label}
    </span>
  );
}

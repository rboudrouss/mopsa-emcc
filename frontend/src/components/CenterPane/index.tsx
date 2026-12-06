import { useAppStore } from "@/lib/store";
import { getCodeFilePath } from "@/lib/mopsa-client";
import { findById, getWorkspaceForFile } from "@/lib/tree";
import { IssueCard } from "@/components/ui/IssueCard";
import { CodeEditor } from "./CodeEditor";
import { OverlayToggles } from "./OverlayToggles";
import { inStrip, openAlarm, useAlarms, useAlarmSelection } from "@/lib/alarms";
import { ConfigEditor } from "./ConfigEditor";
import { useEditorNav } from "@/lib/editor-nav";
import { useImportNotes } from "@/lib/hooks/use-import-notes";
import { exampleApart, keepExample } from "@/lib/examples";

interface CenterPaneProps {
  resolvedTheme: "light" | "dark";
  // Mobile layout provides its own Source/Config/Results tab switcher.
  hideTabBar?: boolean;
}

export function CenterPane({ resolvedTheme, hideTabBar }: CenterPaneProps) {
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const fileTree = useAppStore((s) => s.fileTree);
  const activeFile = useAppStore((s) => s.activeFile);

  const codeFilePath = getCodeFilePath();
  const { alarms } = useAlarms();
  const selected = useAlarmSelection((s) => s.selected);
  const stripAlarms = alarms.filter((a) => inStrip(a, codeFilePath));
  const goneCount = stripAlarms.filter((a) => a.status === "gone").length;
  const issueCount = stripAlarms.length - goneCount;

  const fileName =
    (activeFile ? findById(fileTree, activeFile)?.name : null) ?? "untitled";
  const workspacePath = activeFile
    ? getWorkspaceForFile(fileTree, activeFile)
    : null;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        background: "var(--bg-base)",

        borderLeft: "1px solid var(--border)",
        borderRight: "1px solid var(--border)",
        boxSizing: "border-box",
      }}
    >
      {/* Tab bar */}
      {!hideTabBar && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            background: "var(--bg-surface)",
            borderBottom: "1px solid var(--border)",
            flexShrink: 0,
          }}
        >
          <Tab
            label={fileName}
            active={activeTab === "source"}
            onClick={() => setActiveTab("source")}
          />
          <Tab
            label="config.json"
            active={activeTab === "config"}
            onClick={() => setActiveTab("config")}
          />
          <AnalysisScope workspacePath={workspacePath} />
          <div style={{ flex: 1 }} />
          {activeTab === "source" && <OverlayToggles />}
        </div>
      )}

      {/* Editor area */}
      <div style={{ flex: 1, minHeight: 0 }}>
        {activeTab === "source" ? (
          <CodeEditor resolvedTheme={resolvedTheme} />
        ) : (
          <ConfigEditor resolvedTheme={resolvedTheme} />
        )}
      </div>

      {/* Issue strip */}
      {stripAlarms.length > 0 && (
        <div
          style={{
            flexShrink: 0,
            maxHeight: 200,
            overflowY: "auto",
            borderTop: "1px solid var(--border)",
            background: "var(--bg-surface)",
            display: "flex",
            flexDirection: "column",
            gap: 1,
            padding: "4px 8px",
          }}
        >
          <div
            style={{
              fontSize: 10,
              fontWeight: 600,
              color: "var(--text-muted)",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              padding: "4px 4px 2px",
            }}
          >
            {issueCount} issue{issueCount !== 1 ? "s" : ""}
            {goneCount > 0 && ` · ${goneCount} gone`}
          </div>
          {stripAlarms.map((alarm, i) => (
            <IssueCard
              key={alarm.id}
              alarm={alarm}
              index={i}
              codeFilePath={codeFilePath}
              selected={alarm.id === selected}
              onClick={() => openAlarm(alarm, codeFilePath)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function AnalysisScope({ workspacePath }: { workspacePath: string | null }) {
  const grouped = useImportNotes().filter((n) => !n.notFound && !workspacePath);
  const requestReveal = useEditorNav((s) => s.requestReveal);
  const apart = useAppStore((s) => !!exampleApart(s));
  if (apart)
    return (
      <span style={{ display: "flex", padding: "0 12px", fontSize: 11, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
        <span title="Opened from the Examples panel, apart from your files. Editing it adds it to them.">
          example, not in your files
        </span>
        <button className="scope-hint" onClick={keepExample}>
          · add to my files
        </button>
      </span>
    );
  return (
    <span
      style={{
        display: "flex",
        minWidth: 0,
        padding: "0 12px",
        fontSize: 11,
        color: "var(--text-muted)",
        whiteSpace: "nowrap",
      }}
    >
      <span
        title={
          workspacePath
            ? "Analysed with the other files of its workspace"
            : "Not in a workspace, so analysed on its own. Put files in a workspace to analyse them together."
        }
        style={{ overflow: "hidden", textOverflow: "ellipsis" }}
      >
        {workspacePath ? `analysed with workspace ${workspacePath}` : `analysed alone`}
      </span>
      {grouped.length > 0 && (
        <button
          className="scope-hint"
          onClick={() => requestReveal(grouped[0].line)}
          title={grouped[0].message}
        >
          · put in a workspace?
        </button>
      )}
    </span>
  );
}

interface TabProps {
  label: string;
  active: boolean;
  onClick: () => void;
}

function Tab({ label, active, onClick }: TabProps) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 5,
        padding: "8px 16px",
        background: "none",
        border: "none",
        borderBottom: active
          ? "2px solid var(--color-accent)"
          : "2px solid transparent",
        borderRadius: 0,
        cursor: "pointer",
        fontSize: 12,
        fontFamily: "'JetBrains Mono', monospace",
        color: active ? "var(--text-primary)" : "var(--text-muted)",
        fontWeight: active ? 500 : 400,
        transition: "color 120ms, border-color 120ms",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </button>
  );
}

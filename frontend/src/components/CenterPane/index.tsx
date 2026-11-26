import { useAppStore } from "@/lib/store";
import { getCodeFilePath } from "@/lib/mopsa-client";
import { findById, getWorkspaceForFile } from "@/lib/tree";
import { inFile } from "@/lib/index";
import { IssueCard } from "@/components/ui/IssueCard";
import { CodeEditor } from "./CodeEditor";
import { OverlayToggles } from "./OverlayToggles";
import { revealInEditor } from "@/lib/editor-nav";
import type { CheckItem } from "@/lib/types";
import { ConfigEditor } from "./ConfigEditor";

interface CenterPaneProps {
  resolvedTheme: "light" | "dark";
  // Mobile layout provides its own Source/Config/Results tab switcher.
  hideTabBar?: boolean;
}

export function CenterPane({ resolvedTheme, hideTabBar }: CenterPaneProps) {
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const checks = useAppStore((s) => s.checks);
  const fileTree = useAppStore((s) => s.fileTree);
  const activeFile = useAppStore((s) => s.activeFile);

  const codeFilePath = getCodeFilePath();
  const warnChecks = checks.filter((c) => {
    if (c.kind !== "warning" && c.kind !== "error") return false;
    if (!c.range?.start) return false;
    if (inFile(c.range.start.file, codeFilePath)) return true;
    return c.callstack.some(
      (f) => f.range?.start && inFile(f.range.start.file, codeFilePath),
    );
  });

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
          <AnalysisScope workspacePath={workspacePath} fileName={fileName} />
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
      {warnChecks.length > 0 && (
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
            {warnChecks.length} issue{warnChecks.length !== 1 ? "s" : ""}
          </div>
          {warnChecks.map((check, i) => (
            <IssueCard
              key={i}
              check={check}
              index={i}
              codeFilePath={codeFilePath}
              onClick={() => revealIssue(check, codeFilePath)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function AnalysisScope({
  workspacePath,
  fileName,
}: {
  workspacePath: string | null;
  fileName: string;
}) {
  return (
    <span
      title={
        workspacePath
          ? "Analysed with the other files of its workspace"
          : "In no workspace: analysed on its own. Put files in a workspace to analyse them together."
      }
      style={{
        padding: "0 12px",
        fontSize: 11,
        color: "var(--text-muted)",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
      }}
    >
      analysed:{" "}
      {workspacePath ? `workspace ${workspacePath}` : `${fileName} alone`}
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

/** Jumps to an issue: its own line when it is in the open file, else the
 *  call site in this file that leads to it. */
function revealIssue(check: CheckItem, codeFilePath: string) {
  const start = check.range.start;
  if (!start) return;
  if (inFile(start.file, codeFilePath)) return revealInEditor(null, start.line);
  const site = check.callstack.find(
    (f) => f.range?.start && inFile(f.range.start.file, codeFilePath),
  )?.range.start;
  if (site) revealInEditor(null, site.line);
  else revealInEditor(start.file, start.line);
}

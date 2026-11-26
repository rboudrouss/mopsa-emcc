import { useAppStore } from "@/lib/store";
import { AboutPanel } from "./AboutPanel";
import { DomainsPanel } from "./DomainsPanel";
import { ExamplesPanel } from "./ExamplesPanel";
import { FilesPanel } from "./FilesPanel";
import { OptionsPanel } from "./OptionsPanel";

export function SecondarySidebar() {
  const activePanel = useAppStore((s) => s.activePanel);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: "var(--bg-surface)",
        borderRight: "1px solid var(--border)",
        overflowY: "auto",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {activePanel === "files" && <FilesPanel />}
      {activePanel === "examples" && <ExamplesPanel />}
      {activePanel === "domains" && <DomainsPanel />}
      {activePanel === "options" && <OptionsPanel />}
      {activePanel === "about" && <AboutPanel />}
    </div>
  );
}

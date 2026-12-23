import { useEffect, useRef, useState } from "react";
import { XIcon, InfoIcon } from "lucide-react";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { ActivityBar } from "@/components/ActivityBar";
import { CenterPane } from "@/components/CenterPane";
import { MobileLayout } from "@/components/Mobile";
import { RightPanel } from "@/components/RightPanel";
import { SecondarySidebar } from "@/components/SecondarySidebar";
import { TopBar } from "@/components/TopBar";
import { useIsMobile } from "@/lib/hooks/use-media-query";
import { useRun } from "@/lib/hooks/use-run";
import { useDebouncedFn } from "@/lib/hooks/use-debounced-fn";
import { useTheme } from "@/lib/hooks/use-theme";
import { usePresets } from "@/lib/hooks/use-presets";
import { useAppStore } from "@/lib/store";
import { computeRunSignature } from "@/lib/analysis-args";
import { getBackend, isWasmFallback } from "@/lib/backend";
import { openLink } from "@/lib/open-link";
import { embedded } from "@/lib/session";
import { LinkBanners } from "@/components/LinkBanners";

export default function App() {
  const { resolved, toggle } = useTheme();
  const isMobile = useIsMobile();
  const { data: presets, isSuccess } = usePresets();
  const { run: runAnalysis, isAnalyzing } = useRun();
  const activePanel = useAppStore((s) => s.activePanel);

  const code = useAppStore((s) => s.code);
  const configText = useAppStore((s) => s.configText);
  const optionValues = useAppStore((s) => s.optionValues);
  const activeFile = useAppStore((s) => s.activeFile);
  const fileTree = useAppStore((s) => s.fileTree);
  const applyPreset = useAppStore((s) => s.applyPreset);
  const setPresets = useAppStore((s) => s.setPresets);
  const autoRun = useAppStore((s) => s.autoRun);

  // Initialise config from presets once they load
  useEffect(() => {
    if (!isSuccess || !presets) return;
    setPresets(presets);
    const state = useAppStore.getState();
    if (!state.configText) {
      const langKey = state.lang as keyof typeof presets.configs;
      const langConfigs = presets.configs[langKey] ?? presets.configs.c;
      const firstConfig = langConfigs["default.json"] ?? mopsaJs.configUni;
      mopsaJs.setConfig(firstConfig);
      applyPreset("default.json", firstConfig);
    }
  }, [isSuccess, presets, applyPreset, setPresets]);

  // Open what the page's link brings (#share=…, ?open=…) once presets are
  // known.
  const sharedImported = useRef(false);
  const [linkOpened, setLinkOpened] = useState(false);
  useEffect(() => {
    if (!isSuccess || !presets || sharedImported.current) return;
    sharedImported.current = true;
    void openLink(presets).finally(() => setLinkOpened(true));
  }, [isSuccess, presets]);

  const debouncedRun = useDebouncedFn(runAnalysis, 500);

  const prevRunSig = useRef<string | null>(null);
  const prevActiveFile = useRef<string | null>(activeFile);
  const prevTree = useRef(fileTree);

  // Auto-run on code/config/option changes. A bare file switch, or a
  // change of the files (a workspace made, a file moved), re-runs only if
  // the run signature changed; switching within a C/C+Py workspace, or
  // Python with a fixed entry point, leaves it identical. When it changed,
  // the results shown are of other files: cleared, auto-run or not.
  useEffect(() => {
    const sig = computeRunSignature();
    const fileSwitched = activeFile !== prevActiveFile.current;
    const treeChanged = fileTree !== prevTree.current;
    const analysisChanged = (!fileSwitched && !treeChanged) || sig !== prevRunSig.current;

    prevActiveFile.current = activeFile;
    prevTree.current = fileTree;
    prevRunSig.current = sig;

    if ((fileSwitched || treeChanged) && analysisChanged) useAppStore.getState().clearAnalysis();
    if (autoRun && analysisChanged) debouncedRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRun, code, configText, JSON.stringify(optionValues), activeFile, fileTree]);

  if (isMobile) {
    return (
      <>
        <MobileLayout
          isAnalyzing={isAnalyzing}
          onRunClick={runAnalysis}
          resolvedTheme={resolved}
          onThemeToggle={toggle}
          banners={<LinkBanners linkOpened={linkOpened} />}
        />
        {!embedded && <JsooBackendBanner />}
      </>
    );
  }

  // Embedded in another page (?embed): the editor and the results
  if (embedded) {
    return (
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr",
          gridTemplateRows: "48px auto 1fr",
          height: "100dvh",
          width: "100vw",
          overflow: "hidden",
          background: "var(--bg-base)",
        }}
      >
        <TopBar
          isAnalyzing={isAnalyzing}
          onRunClick={runAnalysis}
          resolvedTheme={resolved}
          onThemeToggle={toggle}
          embedded
        />
        <LinkBanners linkOpened={linkOpened} />
        <PanelGroup direction="horizontal" style={{ height: "100%", overflow: "hidden" }}>
          <Panel minSize={30} id="center" order={1} style={{ overflow: "hidden" }}>
            <CenterPane resolvedTheme={resolved} />
          </Panel>
          <PanelResizeHandle style={resizeHandleStyle} />
          <Panel defaultSize={40} minSize={20} id="right" order={2} style={{ overflow: "hidden" }}>
            <RightPanel isAnalyzing={isAnalyzing} />
          </Panel>
        </PanelGroup>
      </div>
    );
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "44px 1fr",
        gridTemplateRows: "48px auto 1fr",
        height: "100dvh",
        width: "100vw",
        overflow: "hidden",
        background: "var(--bg-base)",
      }}
    >
      <TopBar
        isAnalyzing={isAnalyzing}
        onRunClick={runAnalysis}
        resolvedTheme={resolved}
        onThemeToggle={toggle}
      />
      <LinkBanners linkOpened={linkOpened} />
      <ActivityBar resolvedTheme={resolved} onThemeToggle={toggle} />
      <PanelGroup
        direction="horizontal"
        autoSaveId="mopsa-layout"
        style={{ gridColumn: 2, height: "100%", overflow: "hidden" }}
      >
        {activePanel && (
          <>
            <Panel
              defaultSize={20}
              minSize={12}
              maxSize={40}
              id="left"
              order={1}
              style={{ overflow: "hidden" }}
            >
              <SecondarySidebar />
            </Panel>
            <PanelResizeHandle style={resizeHandleStyle} />
          </>
        )}
        <Panel
          minSize={30}
          id="center"
          order={2}
          style={{ overflow: "hidden" }}
        >
          <CenterPane resolvedTheme={resolved} />
        </Panel>
        <PanelResizeHandle style={resizeHandleStyle} />
        <Panel
          defaultSize={25}
          minSize={15}
          maxSize={45}
          id="right"
          order={3}
          style={{ overflow: "hidden" }}
        >
          <RightPanel isAnalyzing={isAnalyzing} />
        </Panel>
      </PanelGroup>
      <JsooBackendBanner />
    </div>
  );
}

const JSOO_BANNER_KEY = "mopsa-jsoo-banner-dismissed";

/**
 * One-time (per session) dismissable notice shown when the pure-JavaScript
 * backend is active, reminding that C / cross-language analysis is only
 * available with the WASM backend.
 */
function JsooBackendBanner() {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(JSOO_BANNER_KEY) === "1";
    } catch {
      return false;
    }
  });
  if (dismissed || getBackend() !== "jsoo") return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(JSOO_BANNER_KEY, "1");
    } catch {
      /* no sessionStorage */
    }
    setDismissed(true);
  };

  return (
    <div
      role="status"
      style={{
        position: "fixed",
        top: 56,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 50,
        display: "flex",
        alignItems: "flex-start",
        gap: 8,
        maxWidth: "min(460px, calc(100vw - 24px))",
        width: "max-content",
        padding: "10px 12px",
        background: "var(--bg-elevated)",
        border: "1px solid color-mix(in srgb, #f5b544 45%, transparent)",
        borderRadius: 8,
        boxShadow: "0 4px 16px rgba(0,0,0,0.25)",
        fontSize: 12,
        color: "var(--text-primary)",
        lineHeight: 1.5,
      }}
    >
      <InfoIcon
        size={14}
        style={{ color: "#f5b544", flexShrink: 0, marginTop: 1 }}
      />
      <div style={{ flex: 1 }}>
        <span style={{ fontWeight: 600 }}>
          {isWasmFallback()
            ? "This browser does not support WebAssembly. Using the JavaScript backend. "
            : "JavaScript backend active. "}
        </span>
        C analysis is not supported, only Python and Universal are. Relational
        domains are handled by the pure-OCaml VPL library (polyhedra) instead
        of Apron.
        {!isWasmFallback() &&
          " The full analyzer is available via Options > Browser Compat > Analysis backend."}
      </div>
      <button
        onClick={dismiss}
        title="Dismiss"
        style={{
          background: "none",
          border: "none",
          cursor: "pointer",
          color: "var(--text-muted)",
          padding: 2,
          flexShrink: 0,
          display: "flex",
        }}
      >
        <XIcon size={13} />
      </button>
    </div>
  );
}

const resizeHandleStyle: React.CSSProperties = {
  width: 4,
  cursor: "col-resize",
  flexShrink: 0,
};

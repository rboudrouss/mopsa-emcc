import { useMutation } from "@tanstack/react-query";
import { analyzeJson, parseConfigText } from "../mopsa-client";
import { computeAnalysisArgs, computeRunSignature } from "../analysis-args";
import { useAppStore } from "../store";
import { DEFAULT_OPTION_VALUES } from "../options-schema";
import { snapshotRun, useRunCompare } from "../run-compare";
import { getWorkspaceForFile } from "../tree";
import { PROFILE_FILE, PROFILE_FLAGS, PROGRESS_FLAGS, useProgress } from "../progress";
import { getBackend } from "../backend";
import { readChoice } from "../domain-builder";

// The times the function_profiler hook prints, already in the profile panel
// (it would land in the warnings, before the JSON).
const PROFILE_TABLE = /^Functions profiling:\n(?:.*s\(total\) .*s\(self\) .*\n)*/m;

function currentSnapshot() {
  const s = useAppStore.getState();
  const options = Object.fromEntries(
    Object.entries(s.optionValues).filter(
      ([flag, v]) =>
        !flag.startsWith("__") && v !== undefined && v !== DEFAULT_OPTION_VALUES[flag],
    ),
  );
  const parsed = parseConfigText(s.configText);
  const settings = { config: s.configText, choice: parsed ? readChoice(parsed) : null, options };
  const scope = s.activeFile
    ? (getWorkspaceForFile(s.fileTree, s.activeFile) ?? s.activeFile)
    : "";
  return snapshotRun(s.checks, s.analysisTime, settings, scope);
}

export function useAnalysis() {
  const setAnalysisResult = useAppStore((s) => s.setAnalysisResult);

  const mutation = useMutation({
    mutationFn: () => {
      const args = computeAnalysisArgs();
      if (!args) return Promise.resolve({ raw: "", parsed: null, durationMs: 0 });
      const progress = useProgress.getState();
      progress.start();
      if (getBackend() !== "wasm") return analyzeJson(args);
      // Profiled after the user's flags, so its -flamegraph path wins.
      if (useAppStore.getState().optionValues["__profiler"] === true)
        return analyzeJson(
          [...PROGRESS_FLAGS, ...args, ...PROFILE_FLAGS],
          progress.update,
          [PROFILE_FILE],
        ).then((r) => r && { ...r, raw: r.raw.replace(PROFILE_TABLE, "") });
      return analyzeJson([...PROGRESS_FLAGS, ...args], progress.update);
    },
    onMutate: () => computeRunSignature(),
    // null or a changed signature ⇒ superseded, or no longer the page's analysis.
    onSuccess: (r, _, signature) => {
      if (!r || computeRunSignature() !== signature) return;
      setAnalysisResult(r);
      const s = useAppStore.getState();
      if (s.analysisSuccess) useRunCompare.getState().record(currentSnapshot());
    },
  });

  return {
    run: () => mutation.mutate(),
    isAnalyzing: mutation.isPending,
    error: mutation.error,
  };
}

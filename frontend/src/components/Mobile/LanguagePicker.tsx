import { DEFAULT_CODE } from "@/lib/mopsa-client";
import { useAppStore } from "@/lib/store";
import { findByPath } from "@/lib/tree";
import type { SupportedLanguage } from "@/lib/types";

const LANGUAGES: { lang: SupportedLanguage; label: string; path: string }[] = [
  { lang: "c", label: "C", path: "c-single/example.c" },
  { lang: "python", label: "Python", path: "python/example.py" },
  { lang: "universal", label: "Universal", path: "universal/example.u" },
];

function openLanguage(lang: SupportedLanguage) {
  const { path } = LANGUAGES.find((l) => l.lang === lang)!;
  const store = useAppStore.getState;
  if (!findByPath(store().fileTree, path)) {
    store().importFiles([{ path, content: DEFAULT_CODE[lang] }]);
    store().markWorkspaces([{ path: path.split("/")[0] }]);
  }
  store().selectFile(findByPath(store().fileTree, path)!.id);
}

export function LanguagePicker() {
  const lang = useAppStore((s) => s.lang);

  return (
    <select
      aria-label="Language"
      value={lang}
      onChange={(e) => openLanguage(e.target.value as SupportedLanguage)}
      style={{
        height: 24,
        padding: "0 4px",
        background: "var(--bg-elevated)",
        border: "1px solid var(--border)",
        borderRadius: 4,
        color: "var(--text-secondary)",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 11,
        flexShrink: 0,
        cursor: "pointer",
      }}
    >
      {LANGUAGES.map((l) => (
        <option key={l.lang} value={l.lang}>
          {l.label}
        </option>
      ))}
    </select>
  );
}

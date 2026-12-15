import { ExternalLinkIcon } from "lucide-react";
import {
  EXAMPLES,
  chooseStep,
  currentStep,
  exampleApart,
  exampleOfActive,
  keepExample,
  openExample,
  type Example,
} from "@/lib/examples";
import { unsupportedOptionsReason, unsupportedReason } from "@/lib/backend";
import { temporary } from "@/lib/session";
import { useAppStore } from "@/lib/store";
import { getNodePath } from "@/lib/tree";

const TRY_MOPSA = "https://try-mopsa.rmonat.fr/";
const MOPSA_WEB = "https://gitlab.com/rmonat/mopsa-web";
const CC_BY_SA = "https://creativecommons.org/licenses/by-sa/4.0/";

const LANGUAGES: [Example["lang"], string][] = [
  ["universal", "Universal"],
  ["c", "C"],
  ["python", "Python"],
];

const alarms = (n: number) => (n === 0 ? "no alarm" : n === 1 ? "1 alarm" : `${n} alarms`);

export function ExamplesPanel() {
  const openId = useAppStore((s) => exampleOfActive(s));
  const ready = useAppStore((s) => s.presets !== null);

  return (
    <div style={{ display: "flex", flexDirection: "column", paddingBottom: 16 }}>
      <Header>Examples</Header>
      <p style={{ ...TEXT, padding: "0 16px 6px" }}>
        Small programs analysed with several abstract domains, to compare what each one proves. An example opens outside your files,
        with its first configuration. Pick another configuration to see the alarms change.
      </p>

      {LANGUAGES.map(([lang, label]) => (
        <div key={lang} style={{ display: "flex", flexDirection: "column" }}>
          <Header>{label}</Header>
          {unsupportedReason(lang, false) && (
            <p style={{ ...TEXT, padding: "0 16px 6px", color: "var(--text-muted)" }}>
              Needs the WebAssembly backend, in Options → Browser Compat.
            </p>
          )}
          {EXAMPLES.filter((e) => e.lang === lang).map((e) => (
            <ExampleItem key={e.id} example={e} open={openId === e.id} ready={ready} />
          ))}
        </div>
      ))}

      <p style={{ ...TEXT, padding: "12px 16px 0", color: "var(--text-muted)" }}>
        From <A href={TRY_MOPSA}>Try-Mopsa</A> by Raphaël Monat (<A href={MOPSA_WEB}>source</A>), under{" "}
        <A href={CC_BY_SA}>CC BY-SA 4.0</A>. The C examples are translations of Universal ones.
      </p>
    </div>
  );
}

function ExampleItem({ example, open, ready }: { example: Example; open: boolean; ready: boolean }) {
  const step = useAppStore(() => (open ? currentStep(example) : -1));
  const apart = useAppStore((s) => exampleApart(s)?.id === example.id);
  const folder = useAppStore((s) => (s.activeFile && getNodePath(s.fileTree, s.activeFile)?.split("/")[0]) || "");
  const unsupported = unsupportedReason(example.lang, false);

  return (
    <div
      data-example={example.id}
      style={{
        margin: "2px 8px",
        borderRadius: 6,
        background: open ? "var(--bg-elevated)" : "none",
        border: open ? "1px solid var(--border)" : "1px solid transparent",
      }}
    >
      <button
        disabled={!ready && !unsupported}
        aria-disabled={!!unsupported}
        title={unsupported ?? undefined}
        onClick={() => !unsupported && openExample(example)}
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: 8,
          width: "100%",
          padding: "6px 8px",
          background: "none",
          border: "none",
          cursor: unsupported ? "not-allowed" : ready ? "pointer" : "wait",
          opacity: unsupported ? 0.45 : 1,
          textAlign: "left",
          fontSize: 12,
          fontWeight: open ? 600 : 500,
          color: "var(--text-primary)",
        }}
      >
        {example.title}
        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, color: "var(--text-muted)" }}>
          {example.file}
        </span>
      </button>
      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "0 8px 8px" }}>
          <p style={TEXT}>{example.lesson}</p>
          <div role="group" aria-label="Configurations" style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {example.steps.map((s, i) => {
              const reason = unsupportedOptionsReason(s.settings.options);
              return (
                <button
                  key={s.label}
                  aria-pressed={i === step}
                  aria-disabled={!!reason}
                  title={reason ?? undefined}
                  onClick={() => !reason && chooseStep(example, i)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "4px 8px",
                    borderRadius: 4,
                    cursor: reason ? "not-allowed" : "pointer",
                    opacity: reason ? 0.45 : 1,
                    fontSize: 11,
                    textAlign: "left",
                    background: i === step ? "var(--bg-surface)" : "none",
                    border: i === step ? "1px solid #f5b544" : "1px solid var(--border)",
                    color: "var(--text-primary)",
                  }}
                >
                  <span>{s.label}</span>
                  {reason ? (
                    <span style={{ color: "var(--text-muted)" }}>WebAssembly only</span>
                  ) : (
                    <span style={{ color: s.alarms === 0 ? "#4ade80" : "#f5b544" }}>{alarms(s.alarms)}</span>
                  )}
                </button>
              );
            })}
          </div>
          {apart ? (
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                onClick={keepExample}
                style={{
                  flexShrink: 0,
                  padding: "4px 8px",
                  borderRadius: 4,
                  cursor: "pointer",
                  fontSize: 11,
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border)",
                  color: "var(--text-primary)",
                }}
              >
                Add to my files
              </button>
            </div>
          ) : (
            !temporary && (
              <span style={{ ...TEXT, fontSize: 11, color: "var(--text-muted)" }}>In your files, in {folder}/</span>
            )
          )}
        </div>
      )}
    </div>
  );
}

const TEXT = { margin: 0, fontSize: 12, lineHeight: 1.55, color: "var(--text-secondary)" } as const;

function Header({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        padding: "10px 16px 6px",
        fontSize: 11,
        fontWeight: 600,
        color: "var(--text-muted)",
        textTransform: "uppercase",
        letterSpacing: "0.06em",
      }}
    >
      {children}
    </div>
  );
}

function A({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{ color: "var(--color-accent)", textDecoration: "none", display: "inline-flex", alignItems: "baseline", gap: 2 }}
    >
      {children}
      <ExternalLinkIcon size={9} style={{ alignSelf: "center" }} />
    </a>
  );
}

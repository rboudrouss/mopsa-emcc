import { MEMORY_DOMAINS, VALUE_DOMAINS, type DomainChoice } from "./domain-builder";
import { DEFAULT_OPTION_VALUES, OPTIONS_SCHEMA, type OptionSpec } from "./options-schema";

/** What a run was analyzed with, to tell what changed between two runs. */
export interface RunSettings {
  config: string;
  choice: DomainChoice | null;
  /** The options away from their default. */
  options: Record<string, unknown>;
}

const DOMAINS: [string, (c: DomainChoice) => boolean][] = [
  ["integer intervals", (c) => c.intervals],
  ["float intervals", (c) => c.floats],
  ...VALUE_DOMAINS.map((d): [string, (c: DomainChoice) => boolean] => [
    d.label.toLowerCase(),
    (c) => c.values.includes(d.id),
  ]),
  ...MEMORY_DOMAINS.map((d): [string, (c: DomainChoice) => boolean] => [
    d.label.toLowerCase(),
    (c) => c.memory.includes(d.id),
  ]),
  ["branch partitioning", (c) => c.branches],
];

const RELATIONS = { none: "", packed: "relations per function", all: "relations on all variables" };

const SPECS = new Map<string, OptionSpec>(
  OPTIONS_SCHEMA.flatMap((g) => g.options.map((o) => [o.flag, o])),
);

export function joinAnd(items: string[]): string {
  return items.length < 2
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1) + ".";
const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

function domainChanges(base: DomainChoice, cur: DomainChoice): string[] {
  const enabled = DOMAINS.filter(([, has]) => has(cur) && !has(base)).map(([l]) => l);
  const disabled = DOMAINS.filter(([, has]) => has(base) && !has(cur)).map(([l]) => l);
  let switched: string | null = null;
  if (base.relations !== cur.relations) {
    if (base.relations === "none") enabled.push(RELATIONS[cur.relations]);
    else if (cur.relations === "none") disabled.push(RELATIONS[base.relations]);
    else switched = `${RELATIONS[cur.relations]} instead of ${RELATIONS[base.relations].replace(/^relations /, "")}`;
  }
  return [
    enabled.length ? `enabled ${joinAnd(enabled)}` : "",
    disabled.length ? `disabled ${joinAnd(disabled)}` : "",
    switched ?? "",
  ]
    .filter(Boolean)
    .map(sentence);
}

function shown(v: unknown): string {
  return typeof v === "string" ? v : JSON.stringify(v);
}

function optionChanges(base: Record<string, unknown>, cur: Record<string, unknown>): string | null {
  const flags = [...new Set([...Object.keys(base), ...Object.keys(cur)])];
  const value = (o: Record<string, unknown>, f: string) => (f in o ? o[f] : DEFAULT_OPTION_VALUES[f]);
  const parts = flags
    .filter((f) => JSON.stringify(value(base, f)) !== JSON.stringify(value(cur, f)))
    .map((f) => {
      const spec = SPECS.get(f);
      const label = lower(spec?.label ?? f);
      const v = value(cur, f);
      if (spec?.type === "bool" || typeof v === "boolean") return `${label} ${v ? "on" : "off"}`;
      if (v === "" || v === undefined || v === null) return `${label} cleared`;
      return `${label} set to ${shown(v)}`;
    });
  return parts.length ? sentence(parts.join(", ")) : null;
}

/** "Enabled congruences.", "Disabled relations per function." and the like. */
export function settingsChanges(base: RunSettings, cur: RunSettings): string[] {
  const told: string[] = [];
  const domains = base.choice && cur.choice ? domainChanges(base.choice, cur.choice) : [];
  told.push(...domains);
  if (!domains.length && base.config !== cur.config) told.push("Changed the config.");
  const options = optionChanges(base.options, cur.options);
  if (options) told.push(options);
  return told;
}

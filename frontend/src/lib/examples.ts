import differenceSame from "@/examples/try-mopsa/difference0.u?raw";
import differenceCopy from "@/examples/try-mopsa/difference1.u?raw";
import loopU from "@/examples/try-mopsa/loop.u?raw";
import loopBreak from "@/examples/try-mopsa/loop_break0.u?raw";
import loopBreakSteps from "@/examples/try-mopsa/loop_break1.u?raw";
import max from "@/examples/try-mopsa/max.u?raw";
import strDouble from "@/examples/try-mopsa/str_double.u?raw";
import strDoubleTwo from "@/examples/try-mopsa/str_double2.u?raw";
import stringLength from "@/examples/try-mopsa/string-length.json?raw";
import stringLengthRelational from "@/examples/try-mopsa/string-length-relational.json?raw";
import attributes from "@/examples/try-mopsa/attributes.py?raw";
import fspath from "@/examples/try-mopsa/fspath.py?raw";
import list from "@/examples/try-mopsa/list.py?raw";
import loopPy from "@/examples/try-mopsa/loop.py?raw";
import recency from "@/examples/try-mopsa/recency.py?raw";
import { applySettings, currentSettings, type SharedSettings } from "./share";
import { useAppStore } from "./store";
import { getAllFilePaths } from "./tree";

/** A configuration to run an example with, and the alarms Mopsa then reports. */
export interface ExampleStep {
  label: string;
  settings: SharedSettings;
  alarms: number;
}

export interface Example {
  id: string;
  title: string;
  lang: "universal" | "python";
  file: string;
  source: string;
  lesson: string;
  steps: ExampleStep[];
}

export const EXAMPLES_FOLDER = "examples";

const preset = (name: string, options: Record<string, unknown> = {}): SharedSettings => ({
  preset: name,
  options,
});
const config = (text: string): SharedSettings => ({ config: text, options: {} });

const INTERVALS = preset("default.json");
const RELATIONS = "domains:universal:all";
const OCTAGONS = preset(RELATIONS, { "-numeric": "octagon" });
const EQUALITIES = preset(RELATIONS, { "-numeric": "lineq" });
const POLYHEDRA = preset(RELATIONS);

export const EXAMPLES: Example[] = [
  {
    id: "loop-bound",
    title: "A counter up to its bound",
    lang: "universal",
    file: "loop.u",
    source: loopU,
    lesson:
      "Intervals bound i and j separately, i ∈ [10, 20] and j ∈ [10, 20], so they cannot prove i == j after the loop. The proof needs the relation i ≤ j through the loop. Octagons keep it, linear equalities do not.",
    steps: [
      { label: "Intervals", settings: INTERVALS, alarms: 1 },
      { label: "Linear equalities", settings: EQUALITIES, alarms: 1 },
      { label: "Octagons", settings: OCTAGONS, alarms: 0 },
    ],
  },
  {
    id: "difference-same",
    title: "A variable minus itself",
    lang: "universal",
    file: "difference0.u",
    source: differenceSame,
    lesson:
      "Intervals compute i - i as [0, 100] - [0, 100] = [-100, 100], because they do not know that both operands are the same value. Any relational domain proves r == 0.",
    steps: [
      { label: "Intervals", settings: INTERVALS, alarms: 1 },
      { label: "Linear equalities", settings: EQUALITIES, alarms: 0 },
    ],
  },
  {
    id: "difference-copy",
    title: "A copy, then a difference",
    lang: "universal",
    file: "difference1.u",
    source: differenceCopy,
    lesson:
      "r = j - i relates three variables. Octagons (±x ± y ≤ c) cannot express that, so they lose r == 0. Linear equalities and polyhedra keep it.",
    steps: [
      { label: "Intervals", settings: INTERVALS, alarms: 1 },
      { label: "Octagons", settings: OCTAGONS, alarms: 1 },
      { label: "Linear equalities", settings: EQUALITIES, alarms: 0 },
      { label: "Polyhedra", settings: POLYHEDRA, alarms: 0 },
    ],
  },
  {
    id: "max",
    title: "The maximum of two numbers",
    lang: "universal",
    file: "max.u",
    source: max,
    lesson:
      "Intervals only know r ∈ [0, 100]. Proving r ≥ i and r ≥ j takes inequalities between variables. Octagons have them, linear equalities do not.",
    steps: [
      { label: "Intervals", settings: INTERVALS, alarms: 2 },
      { label: "Linear equalities", settings: EQUALITIES, alarms: 2 },
      { label: "Octagons", settings: OCTAGONS, alarms: 0 },
    ],
  },
  {
    id: "loop-exits",
    title: "Two ways out of a loop",
    lang: "universal",
    file: "loop_break0.u",
    source: loopBreak,
    lesson:
      "The loop ends at the break (i = 42) or at its bound (i = 100), and intervals join the two into [42, 100]. Congruences find i ≡ 42 mod 58, that is {42, 100}. Keeping the branches apart also keeps both exits exact.",
    steps: [
      { label: "Intervals", settings: INTERVALS, alarms: 1 },
      { label: "Intervals, congruences", settings: preset("domains:universal:congruences"), alarms: 0 },
      { label: "Intervals, branches apart", settings: preset("domains:universal:branches"), alarms: 0 },
    ],
  },
  {
    id: "loop-exits-steps",
    title: "Two ways out, irregular steps",
    lang: "universal",
    file: "loop_break1.u",
    source: loopBreakSteps,
    lesson:
      "With steps of 1 to 3, the exits are i = 42 and i ∈ [100, 102], and no congruence holds. Keeping the branches apart still separates the two exits.",
    steps: [
      { label: "Intervals", settings: INTERVALS, alarms: 1 },
      { label: "Intervals, congruences", settings: preset("domains:universal:congruences"), alarms: 1 },
      { label: "Intervals, branches apart", settings: preset("domains:universal:branches"), alarms: 0 },
    ],
  },
  {
    id: "string-double",
    title: "A string doubled",
    lang: "universal",
    file: "str_double.u",
    source: strDouble,
    lesson:
      "The string length domain gives |s| and |t| an interval each, unbounded here. Proving |t| == 2 * |s| needs the lengths in a relational domain, so only the two domains together prove it.",
    steps: [
      { label: "String sets", settings: INTERVALS, alarms: 1 },
      { label: "String lengths", settings: config(stringLength), alarms: 1 },
      { label: "String lengths, relations", settings: config(stringLengthRelational), alarms: 0 },
    ],
  },
  {
    id: "string-double-choice",
    title: "One of two strings doubled",
    lang: "universal",
    file: "str_double2.u",
    source: strDoubleTwo,
    lesson:
      "The sets of strings join \"abcd\" and \"ab\" after the if, and lose which t goes with which s. Keeping the two branches apart is enough, and so are string lengths with relations.",
    steps: [
      { label: "String sets", settings: INTERVALS, alarms: 1 },
      { label: "String sets, branches apart", settings: preset("domains:universal:branches"), alarms: 0 },
      { label: "String lengths, relations", settings: config(stringLengthRelational), alarms: 0 },
    ],
  },
  {
    id: "list-length",
    title: "A list filled in a loop",
    lang: "python",
    file: "list.py",
    source: list,
    lesson:
      "Mopsa summarizes the list by its elements and its length. Proving len(l) == j takes a relation between the length and j, which the relational domain keeps.",
    steps: [
      { label: "Values", settings: preset("values.json"), alarms: 1 },
      { label: "Values, relations", settings: preset("values-relational.json"), alarms: 0 },
    ],
  },
  {
    id: "range-step",
    title: "A range with a step",
    lang: "python",
    file: "loop.py",
    source: loopPy,
    lesson:
      "After a range of step 2 up to j, the last i is j - 2 or j - 1. Intervals bound i and j separately. The relational domain bounds i in terms of j.",
    steps: [
      { label: "Values", settings: preset("values.json"), alarms: 1 },
      { label: "Values, relations", settings: preset("values-relational.json"), alarms: 0 },
    ],
  },
  {
    id: "objects-in-list",
    title: "Objects built by a function",
    lang: "python",
    file: "recency.py",
    source: recency,
    lesson:
      "The type analysis knows that each weight is an int but not its value, so it cannot rule out the ValueError of a negative weight. The value analysis tracks the weights, and proves it is never raised.",
    steps: [
      { label: "Types", settings: preset("types.json"), alarms: 4 },
      { label: "Values", settings: preset("values.json"), alarms: 0 },
    ],
  },
  {
    id: "attribute",
    title: "An attribute set in one branch",
    lang: "python",
    file: "attributes.py",
    source: attributes,
    lesson:
      "a.x exists only if the random branch was taken. The AttributeError that Mopsa reports is a real bug, found with every configuration.",
    steps: [
      { label: "Values", settings: preset("values.json"), alarms: 1 },
      { label: "Types", settings: preset("types.json"), alarms: 1 },
    ],
  },
  {
    id: "fspath",
    title: "A hand-written os.fspath",
    lang: "python",
    file: "fspath.py",
    source: fspath,
    lesson:
      "Path.__fspath__ returns 42, which is neither str nor bytes, so fspath(Path()) raises TypeError. This is a real bug, and Mopsa finds it through isinstance and hasattr.",
    steps: [
      { label: "Values", settings: preset("values.json"), alarms: 1 },
      { label: "Types", settings: preset("types.json"), alarms: 1 },
    ],
  },
];

export const examplePath = (e: Example) => `${EXAMPLES_FOLDER}/${e.id}/${e.file}`;

/**
 * Opens an example in its workspace of examples/ (added unless there, kept
 * as the visitor left it otherwise), with the settings of one of its steps.
 */
export function openExample(example: Example, step = 0) {
  const path = examplePath(example);
  const find = () =>
    getAllFilePaths(useAppStore.getState().fileTree).find((f) => f.path === path);
  if (!find()) {
    useAppStore.getState().importFiles([{ path, content: example.source }]);
    useAppStore.getState().markWorkspaces([{ path: `${EXAMPLES_FOLDER}/${example.id}` }]);
  }
  const node = find();
  if (node) useAppStore.getState().selectFile(node.id);
  const presets = useAppStore.getState().presets;
  if (presets && currentStep(example) !== step) applySettings(example.steps[step].settings, presets);
}

const sameOptions = (a: Record<string, unknown>, b: Record<string, unknown>) =>
  Object.keys(a).length === Object.keys(b).length &&
  Object.entries(a).every(([k, v]) => b[k] === v);

/** The step whose settings are the page's, -1 if none. */
export function currentStep(example: Example): number {
  const now = currentSettings();
  return example.steps.findIndex(({ settings }) =>
    settings.config !== undefined
      ? now.config?.trim() === settings.config.trim()
      : now.preset === settings.preset && sameOptions(now.options, settings.options),
  );
}

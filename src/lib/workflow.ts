import { ASPECTS } from "./models";
import { TOOLS } from "./tools";
import { VOICES } from "./sound";

/** A set of steps that make something, run in order, with steps that do not need each other run side by side. */

export type StepKind = "text-in" | "file-in" | "site" | "write" | "improve" | "picture" | "video" | "sound" | "edit" | "join" | "agent" | "check" | "if" | "approve" | "save" | "send" | "notify";
export type FileKind = "image" | "video" | "audio";
export type Setting = string | number | boolean | string[];
export interface Step {
  /** Also the name other steps use for it: {{id}}. */
  id: string;
  name: string;
  kind: StepKind;
  set: Record<string, Setting>;
  /** Only when a yes or no step went this way. */
  when?: { step: string; is: "yes" | "no" };
  /** A failure here does not end the run. */
  optional?: boolean;
}
export interface Flow { steps: Step[] }
/** What a step hands on. */
export interface Value { text?: string; files?: string[]; choice?: "yes" | "no"; score?: number }

interface Base { key: string; label: string; hint?: string; needed?: boolean }
export type Field = Base & (
  | { type: "words"; rows?: number; placeholder?: string }
  | { type: "line"; placeholder?: string }
  | { type: "choice"; options: { value: string; label: string }[]; fallback: string }
  | { type: "number"; min: number; max: number; fallback: number }
  | { type: "flag" }
  | { type: "from"; kinds: FileKind[]; many?: boolean }
  | { type: "agent" | "project" | "look" }
);

export const QUALITY = [{ value: "economy", label: "Draft" }, { value: "standard", label: "Standard" }, { value: "premium", label: "Best" }];
const quality: Field = { key: "quality", label: "Quality", type: "choice", options: QUALITY, fallback: "standard" };
const aspect = (fallback: string): Field => ({ key: "aspect", label: "Shape", type: "choice", options: ASPECTS.map((a) => ({ value: a, label: a })), fallback });
const ANY: FileKind[] = ["image", "video", "audio"];
/** Edits that need nothing painted or recorded. */
export const FLOW_TOOLS = TOOLS.filter((t) => !t.needs && !t.agree);

export interface StepType { name: string; about: string; group: "Start" | "Make" | "Decide" | "Finish"; gives: "text" | FileKind | "choice" | "files" | "none"; fields: Field[] }
export const STEPS: Record<StepKind, StepType> = {
  "text-in": { name: "Ask for words", about: "Filled in each time it runs", group: "Start", gives: "text", fields: [{ key: "example", label: "Example", type: "line", placeholder: "Shown as a hint in the box" }, { key: "value", label: "Filled in already (optional)", type: "words", rows: 2 }] },
  "file-in": { name: "Ask for a file", about: "Chosen each time it runs", group: "Start", gives: "files", fields: [{ key: "kind", label: "What kind", type: "choice", options: [{ value: "image", label: "Picture" }, { value: "video", label: "Video" }, { value: "audio", label: "Sound" }], fallback: "image" }] },
  site: { name: "Read a website", about: "Takes the words from a page", group: "Start", gives: "text", fields: [{ key: "address", label: "Address", type: "line", needed: true, placeholder: "{{website}} or yourshop.com" }] },
  write: { name: "Write", about: "A brief, a script, captions, anything in words", group: "Make", gives: "text", fields: [{ key: "ask", label: "What to write", type: "words", rows: 5, needed: true, placeholder: "Write a short advert brief from this page: {{site}}" }, { key: "pictures", label: "Pictures to look at", type: "from", kinds: ["image"], many: true }] },
  improve: { name: "Improve a prompt", about: "Turns a rough idea into a full instruction", group: "Make", gives: "text", fields: [{ key: "prompt", label: "The rough idea", type: "words", needed: true }, { key: "for", label: "For", type: "choice", options: [{ value: "image", label: "A picture" }, { value: "video", label: "A video" }], fallback: "image" }] },
  picture: { name: "Make a picture", about: "From words, and pictures if you like", group: "Make", gives: "image", fields: [{ key: "prompt", label: "What it shows", type: "words", rows: 4, needed: true }, { key: "pictures", label: "Start from", type: "from", kinds: ["image"], many: true }, aspect("4:5"), quality, { key: "look", label: "Look", type: "look" }] },
  video: { name: "Make a video", about: "From words, or a picture brought to life", group: "Make", gives: "video", fields: [{ key: "prompt", label: "What happens", type: "words", rows: 4, needed: true }, { key: "picture", label: "Start from a picture", type: "from", kinds: ["image"] }, aspect("9:16"), { key: "seconds", label: "Length", type: "choice", options: [{ value: "5", label: "5 s" }, { value: "10", label: "10 s" }], fallback: "5" }, quality] },
  sound: { name: "Make a sound", about: "A voice, music or an effect", group: "Make", gives: "audio", fields: [{ key: "use", label: "What kind", type: "choice", options: [{ value: "voice", label: "Voice" }, { value: "music", label: "Music" }, { value: "sound", label: "Effect" }], fallback: "voice" }, { key: "text", label: "What to say, or what it sounds like", type: "words", needed: true }, { key: "voice", label: "Voice", type: "choice", options: VOICES.map((v) => ({ value: v.id, label: `${v.id}, ${v.sounds} ${v.person}` })), fallback: "Sulafat" }, { key: "seconds", label: "Seconds, for music", type: "number", min: 5, max: 120, fallback: 20 }] },
  edit: { name: "Edit a file", about: "Cut out, sharpen, relight, bring to life", group: "Make", gives: "files", fields: [{ key: "file", label: "File", type: "from", kinds: ["image", "video"], needed: true }, { key: "tool", label: "Edit", type: "choice", options: FLOW_TOOLS.map((t) => ({ value: t.id, label: t.name })), fallback: "cutout" }, { key: "words", label: "In words, if the edit needs them", type: "words", rows: 2 }, quality] },
  join: { name: "Join into a film", about: "Clips, voice and music in one video. Free", group: "Make", gives: "video", fields: [{ key: "clips", label: "Clips and pictures", type: "from", kinds: ["image", "video"], many: true, needed: true }, { key: "voice", label: "Voice", type: "from", kinds: ["audio"] }, { key: "music", label: "Music", type: "from", kinds: ["audio"] }, aspect("9:16"), { key: "keep", label: "Keep the clips' own sound", type: "flag" }] },
  agent: { name: "Ask an agent", about: "Hands a task to one of your agents", group: "Make", gives: "files", fields: [{ key: "agent", label: "Agent", type: "agent", needed: true }, { key: "task", label: "Task", type: "words", rows: 4, needed: true }, { key: "pictures", label: "Files to give it", type: "from", kinds: ANY, many: true }] },
  check: { name: "Check quality", about: "Scores a file from 1 to 5", group: "Decide", gives: "choice", fields: [{ key: "file", label: "File", type: "from", kinds: ANY, needed: true }, { key: "least", label: "Good enough from", type: "number", min: 1, max: 5, fallback: 3 }] },
  if: { name: "Yes or no", about: "Sends the run one way or the other", group: "Decide", gives: "choice", fields: [{ key: "value", label: "Look at", type: "words", rows: 2, needed: true, placeholder: "{{brief}}" }, { key: "test", label: "Is it yes when it", type: "choice", options: [{ value: "has", label: "contains" }, { value: "lacks", label: "does not contain" }, { value: "more", label: "is more than" }, { value: "less", label: "is less than" }, { value: "empty", label: "is empty" }], fallback: "has" }, { key: "other", label: "This", type: "line" }] },
  approve: { name: "Ask me first", about: "Waits for a yes. Nothing after it runs without one", group: "Decide", gives: "choice", fields: [{ key: "note", label: "What to ask", type: "words", rows: 2, placeholder: "Is this good enough to publish?" }, { key: "files", label: "Show", type: "from", kinds: ANY, many: true }] },
  save: { name: "Save the result", about: "Puts files in a project", group: "Finish", gives: "files", fields: [{ key: "files", label: "Files", type: "from", kinds: ANY, many: true, needed: true }, { key: "project", label: "Project", type: "project" }, { key: "approve", label: "Mark as approved", type: "flag" }] },
  send: { name: "Send to another app", about: "Posts the result to a web address, such as an n8n webhook", group: "Finish", gives: "text", fields: [{ key: "address", label: "Address", type: "line", needed: true, placeholder: "https://" }, { key: "note", label: "Words to send", type: "words", rows: 2 }, { key: "files", label: "Files to send", type: "from", kinds: ANY, many: true }] },
  notify: { name: "Tell me", about: "Leaves a message with the run", group: "Finish", gives: "none", fields: [{ key: "message", label: "Message", type: "words", rows: 2, needed: true, placeholder: "Your posts are ready" }] },
};
export const STEP_KINDS = Object.keys(STEPS) as StepKind[];
export const MAX_FLOW_STEPS = 30;
/** Steps that wait for everything before them. */
const LAST: ReadonlySet<StepKind> = new Set(["approve", "save", "send", "notify"]);

const TOKEN = /\{\{\s*([a-z0-9-]+)\s*\}\}/g;
export const tokensIn = (text: string): string[] => [...text.matchAll(TOKEN)].map((m) => m[1]!);
export const fill = (text: string, values: Record<string, Value>): string => text.replace(TOKEN, (_, id: string) => values[id]?.text ?? values[id]?.choice ?? "");

export const slug = (name: string, taken: readonly string[]): string => {
  const start = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "step";
  let id = start;
  for (let n = 2; taken.includes(id); n++) id = `${start}-${n}`;
  return id;
};

export function newStep(kind: StepKind, steps: readonly Step[]): Step {
  const type = STEPS[kind];
  const set: Record<string, Setting> = {};
  for (const f of type.fields) { if (f.type === "choice") set[f.key] = f.fallback; if (f.type === "number") set[f.key] = f.fallback; }
  return { id: slug(type.name, steps.map((s) => s.id)), name: type.name, kind, set };
}

/** What a step hands on, when that depends on how it is set. */
export function givesOf(step: Step): StepType["gives"] {
  if (step.kind === "file-in") return (step.set.kind as FileKind | undefined) ?? "image";
  if (step.kind === "edit") return FLOW_TOOLS.find((t) => t.id === step.set.tool)?.makes === "video" ? "video" : "image";
  return STEPS[step.kind].gives;
}
export const givesFile = (step: Step, kinds: readonly FileKind[]): boolean => { const g = givesOf(step); return g === "files" || (kinds as string[]).includes(g); };
export const givesWords = (step: Step): boolean => ["text", "choice", "files"].includes(givesOf(step)) || step.kind === "agent";

const asList = (value: Setting | undefined): string[] => (Array.isArray(value) ? value : typeof value === "string" && value ? [value] : []);
export const listOf = asList;

/** The steps this one names. */
export function namedIn(step: Step): string[] {
  const found = STEPS[step.kind].fields.flatMap((f) => (f.type === "from" ? asList(step.set[f.key]) : f.type === "words" || f.type === "line" ? tokensIn(String(step.set[f.key] ?? "")) : []));
  return [...new Set([...found, ...(step.when ? [step.when.step] : [])])];
}

/** Everything that must finish before this step starts. */
export function waitsFor(step: Step, steps: readonly Step[]): string[] {
  const before = steps.slice(0, steps.findIndex((s) => s.id === step.id));
  if (LAST.has(step.kind)) return before.map((s) => s.id);
  return [...new Set([...namedIn(step).filter((id) => before.some((s) => s.id === id)), ...before.filter((s) => s.kind === "approve").map((s) => s.id)])];
}

/** How far along each step is, for drawing: steps side by side share a number. */
export function columns(steps: readonly Step[]): Record<string, number> {
  const at: Record<string, number> = {};
  for (const step of steps) at[step.id] = Math.max(-1, ...waitsFor(step, steps).map((id) => at[id] ?? -1)) + 1;
  return at;
}

/** What is wrong with each step, in words. Empty when it is ready to run. */
export function problemsIn(steps: readonly Step[]): Record<string, string> {
  const found: Record<string, string> = {};
  for (const [i, step] of steps.entries()) {
    const before = steps.slice(0, i);
    const type = STEPS[step.kind];
    for (const f of type.fields) {
      const value = step.set[f.key];
      if (f.needed && (value === undefined || value === "" || (Array.isArray(value) && value.length === 0))) { found[step.id] ??= `Fill in "${f.label}".`; continue; }
      if (f.type === "from") for (const id of asList(value)) { const from = before.find((s) => s.id === id); if (!from) found[step.id] ??= `"${f.label}" points at a step that is not before this one.`; else if (!givesFile(from, f.kinds)) found[step.id] ??= `"${from.name}" does not give a file that fits "${f.label}".`; }
      if (f.type === "words" || f.type === "line") for (const id of tokensIn(String(value ?? ""))) if (!before.some((s) => s.id === id)) found[step.id] ??= `{{${id}}} is not a step before this one.`;
    }
    if (step.when && !before.some((s) => s.id === step.when!.step && givesOf(s) === "choice")) found[step.id] ??= "It depends on a yes or no step that is not before this one.";
  }
  return found;
}

/** Questions asked when it starts. */
export const inputsOf = (steps: readonly Step[]): Step[] => steps.filter((s) => s.kind === "text-in" || s.kind === "file-in");

export interface Schedule { every: "day" | "week" | "month"; /** 24-hour clock. */ at: string; /** 1 is Monday. */ weekday: number; /** 1 to 28. */ day: number; zone: string; inputs: Record<string, Value> }

/** The moment a clock in some place shows a given time. */
function momentIn(zone: string, y: number, m: number, d: number, hh: number, mm: number): Date {
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const offsetAt = (t: number) => { const p = Object.fromEntries(parts.formatToParts(t).map((x) => [x.type, x.value])); return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute)) - t; };
  const first = guess - offsetAt(guess);
  return new Date(guess - offsetAt(first));
}

/** When a schedule next comes round, after a given moment. */
export function nextTime(s: Pick<Schedule, "every" | "at" | "weekday" | "day" | "zone">, after: Date): Date {
  const [hh = 9, mm = 0] = s.at.split(":").map(Number);
  const local = new Intl.DateTimeFormat("en-CA", { timeZone: s.zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(after).split("-").map(Number) as [number, number, number];
  for (let i = 0; i <= 62; i++) {
    const date = new Date(Date.UTC(local[0], local[1] - 1, local[2] + i));
    const [y, m, d] = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
    if (s.every === "week" && (date.getUTCDay() + 6) % 7 !== s.weekday - 1) continue;
    if (s.every === "month" && d !== s.day) continue;
    const moment = momentIn(s.zone, y, m, d, hh, mm);
    if (moment > after) return moment;
  }
  return new Date(after.getTime() + 86_400_000);
}

/* ---------- What a run holds ---------- */

export interface Ask { why: "approve" | "money" | "question"; text: string; credits?: number; files?: string[] }
export interface StepState { status: "running" | "asking" | "done" | "skipped" | "failed"; value?: Value; jobIds?: string[]; child?: string; error?: string; tries?: number; ask?: Ask; at: string; endedAt?: string }
export interface FlowRun { type: "flow"; /** Started with a test key: samples only, nothing spent. */ test?: boolean; steps: Step[]; inputs: Record<string, Value>; states: Record<string, StepState>; messages: { at: string; text: string }[] }

export interface AgentDef { id: string; name: string; purpose: string; instructions: string; tools: string[]; budget: number; asks: "always" | "once" | "never"; memory: string }
export interface Turn { at: string; say: string; tool: string; input: Record<string, unknown>; status: "running" | "asking" | "done" | "failed" | "refused"; text: string; files: string[]; jobIds: string[]; ask?: Ask }
export interface AgentRun { type: "agent"; test?: boolean; agent: AgentDef; task: string; files: string[]; turns: Turn[]; /** The person has said yes to spending, for an agent that asks once. */ agreed: boolean; answer: string; results: string[] }
export type RunContent = FlowRun | AgentRun;

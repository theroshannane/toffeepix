import { AppWindow, AudioLines, BadgeCheck, Bell, Bot, Clapperboard, FileInput, Film, FolderInput, Globe, Hand, Image as ImageIcon, PenLine, Send, Sparkles, Split, TextCursorInput, WandSparkles, type LucideIcon } from "lucide-react";
import { STEPS, type Step, type StepKind } from "@/lib/workflow";

export const STEP_ICON: Record<StepKind, LucideIcon> = {
  "text-in": TextCursorInput, "file-in": FileInput, site: Globe, write: PenLine, improve: Sparkles, picture: ImageIcon, video: Clapperboard, sound: AudioLines, edit: WandSparkles, join: Film, agent: Bot,
  check: BadgeCheck, if: Split, approve: Hand, save: FolderInput, send: Send, notify: Bell,
};
export const APP_ICON = AppWindow;

/** What sort of step it is, by colour. */
export const TONE: Record<(typeof STEPS)[StepKind]["group"], { chip: string; line: string }> = {
  Start: { chip: "bg-[#eef2f7] text-[#344054]", line: "#98a2b3" }, Make: { chip: "bg-blue-wash text-blue-deep", line: "#2563eb" }, Decide: { chip: "bg-violet-wash text-violet-deep", line: "#7c3aed" }, Finish: { chip: "bg-green-wash text-green-deep", line: "#16a34a" },
};
export const toneOf = (kind: StepKind) => TONE[STEPS[kind].group];

const plain = (text: string, steps: readonly Step[]): string => text.replace(/\{\{\s*([a-z0-9-]+)\s*\}\}/g, (_, id: string) => `[${steps.find((s) => s.id === id)?.name ?? id}]`);

/** One line about what a step is set to do. */
export function aboutStep(step: Step, steps: readonly Step[]): string {
  const { set } = step;
  const words = String(set.prompt ?? set.ask ?? set.text ?? set.task ?? set.note ?? set.message ?? set.address ?? set.value ?? set.example ?? "");
  if (words) return plain(words, steps);
  if (step.kind === "join") { const n = Array.isArray(set.clips) ? set.clips.length : 1; return `${n} ${n === 1 ? "clip" : "clips"}`; }
  return STEPS[step.kind].about;
}

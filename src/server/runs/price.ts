import type { Aspect, AudioUse, Quality } from "@/lib/models";
import { findBuiltIn } from "@/lib/agents";
import { findTool } from "@/lib/tools";
import { listOf, type Step } from "@/lib/workflow";
import type { Db } from "../db/client";
import { modelFor } from "../edits";
import { AppError } from "../errors";
import { chooseFor } from "../jobs";
import { agentDef } from "./agents";

export interface StepPrice { credits: number; note: string }
const SPOKEN = 220;
const HEADROOM = 1.2;

async function priceStep(db: Db, workspaceId: string, step: Step): Promise<StepPrice> {
  const set = step.set;
  const quality = (set.quality ?? "standard") as Quality;
  const aspect = (set.aspect ?? "1:1") as Aspect;
  const some = (n: number) => Array<string>(n).fill("x");
  if (step.kind === "picture") { const p = await chooseFor(db, { kind: "image", quality, aspect, durationSec: 0, references: some(Math.min(4, listOf(set.pictures).length)) }); return { credits: p.credits, note: p.model.name }; }
  if (step.kind === "video") { const p = await chooseFor(db, { kind: "video", quality, aspect, durationSec: Number(set.seconds ?? 5), references: some(listOf(set.picture).length > 0 ? 1 : 0) }); return { credits: p.credits, note: p.model.name }; }
  if (step.kind === "sound") {
    const use = (set.use ?? "voice") as AudioUse;
    const p = await chooseFor(db, { kind: "audio", quality: "standard", aspect: "1:1", durationSec: use === "voice" ? 0 : Number(set.seconds ?? 20), references: [], prompt: "x".repeat(use === "voice" ? SPOKEN : 40), sound: { use, voices: [], style: "", loop: false } });
    return { credits: p.credits, note: p.model.name };
  }
  if (step.kind === "edit") {
    const tool = findTool(String(set.tool ?? ""));
    if (!tool) return { credits: 0, note: "Choose an edit" };
    const p = await chooseFor(db, { kind: tool.makes, quality, modelId: modelFor(tool, quality), aspect: "1:1", durationSec: tool.seconds?.[0] ?? 5, references: tool.source === "image" ? ["x"] : [], mp: 2 });
    return { credits: p.credits, note: p.model.name };
  }
  if (step.kind === "agent") {
    const agent = findBuiltIn(String(set.agent ?? "")) ?? (set.agent ? await agentDef(db, workspaceId, String(set.agent)) : null);
    return agent ? { credits: agent.budget, note: `At most, for ${agent.name}` } : { credits: 0, note: "Choose an agent" };
  }
  return { credits: 0, note: "" };
}

/** About what each step costs, and a sensible limit for the whole run. */
export async function priceFlow(db: Db, workspaceId: string, steps: readonly Step[]): Promise<{ steps: Record<string, StepPrice>; total: number; suggested: number }> {
  const priced = await Promise.all(steps.map(async (step): Promise<[string, StepPrice]> => [step.id, await priceStep(db, workspaceId, step).catch((error) => { if (error instanceof AppError) return { credits: 0, note: error.message }; throw error; })]));
  const total = priced.reduce((sum, [, p]) => sum + p.credits, 0);
  return { steps: Object.fromEntries(priced), total, suggested: Math.ceil(total * HEADROOM) };
}

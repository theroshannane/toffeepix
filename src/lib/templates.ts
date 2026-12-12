import { findBuiltIn } from "./agents";
import { STEPS, type Step } from "./workflow";

export type TemplateKind = "workflow" | "agent" | "look";
export const TEMPLATE_KINDS: TemplateKind[] = ["workflow", "agent", "look"];

export interface SharedAgent { name: string; purpose: string; instructions: string; tools: string[]; budget: number; asks: "always" | "once" | "never" }
export interface SharedLook { name: string; words: string; colors: string[] }
export interface SharedFlow { steps: Step[] }

/**
 * A copy of a workflow that is safe to show anyone: it keeps the steps and
 * their words, and drops everything that points at the author's own things
 * (projects, looks, their own agents, filled-in answers, web addresses).
 */
export function flowForSharing(steps: readonly Step[]): Step[] {
  return steps.map((step) => {
    const set: Record<string, unknown> = { ...step.set };
    for (const field of STEPS[step.kind].fields) {
      if (field.type === "project" || field.type === "look") delete set[field.key];
      if (field.type === "agent" && !(typeof set[field.key] === "string" && findBuiltIn(set[field.key] as string))) delete set[field.key];
    }
    if (step.kind === "text-in") delete set.value;
    if (step.kind === "send" || step.kind === "site") set.address = step.kind === "site" && typeof set.address === "string" && /\{\{[a-z0-9-]+\}\}/.test(set.address) ? set.address : "";
    return { ...step, set } as Step;
  });
}

/** An agent without what it has been told to remember. */
export function agentForSharing(a: SharedAgent & { memory?: string }): SharedAgent {
  return { name: a.name, purpose: a.purpose, instructions: a.instructions, tools: [...a.tools], budget: a.budget, asks: a.asks };
}

/** A look without its pictures, which belong to its author. */
export function lookForSharing(l: SharedLook & { references?: string[] }): SharedLook {
  return { name: l.name, words: l.words, colors: [...l.colors] };
}

/** Average of the stars, to one place, or null with none. */
export function starsOf(given: readonly number[]): number | null {
  return given.length === 0 ? null : Math.round((given.reduce((a, b) => a + b, 0) / given.length) * 10) / 10;
}

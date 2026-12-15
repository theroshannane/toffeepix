import { z } from "zod";
import { env } from "./env";
import { AppError } from "./errors";
import { interact, outputParts } from "./providers/google";
import { ProviderError } from "./providers/types";
import { isTestMode } from "./test-mode";

/** Parts of JSON Schema that Gemini does not take, or that only we need to enforce. */
const DROPPED = new Set(["$schema", "additionalProperties", "minLength", "maxLength", "pattern", "default"]);

function forGemini(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(forGemini);
  if (node === null || typeof node !== "object") return node;
  return Object.fromEntries(Object.entries(node).filter(([key]) => !DROPPED.has(key)).map(([key, value]) => [key, forGemini(value)]));
}

export const isTextModelConnected = () => env.geminiKey !== "" && !isTestMode();

/** How hard a model thinks before it answers. Only the planning model is told; the others keep their own default. */
const thinkingFor = (model: string) => (model === env.planningModel && env.planningThinking ? { generation_config: { thinking_level: env.planningThinking } } : {});

/** Asks the first model that is free. Google turns people away when a model is busy, so the writing model is the backup. */
async function askOnce(models: readonly string[], request: Record<string, unknown>) {
  for (const [i, model] of models.entries()) {
    try {
      return await interact({ model, ...request, ...thinkingFor(model) }, 90_000);
    } catch (error) {
      const isLast = i === models.length - 1;
      if (isLast || !(error instanceof ProviderError && error.retryable)) throw error;
      console.warn("text model busy, using the backup", model, error.code);
    }
  }
  throw new Error("no text model");
}

/** Pauses before asking again when every model said it was busy. Google's busy spells are usually short. */
export const BUSY_PAUSES_MS = [2_000, 5_000] as const;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Asks again after a short pause when Google says every model is busy. A timeout is not retried, so nobody waits minutes. */
async function ask(models: readonly string[], request: Record<string, unknown>) {
  for (const [round, wait] of [...BUSY_PAUSES_MS, null].entries()) {
    try {
      return await askOnce(models, request);
    } catch (error) {
      if (wait === null || !(error instanceof ProviderError && error.code === "BUSY")) throw error;
      console.warn("text models busy, asking again", round + 1);
      await pause(wait);
    }
  }
  throw new Error("no text model");
}

/** Asks the text model for an answer in a fixed shape. `pictures` are JPEGs for it to look at. */
export async function askJson<T extends z.ZodType>(args: { model: string; system: string; prompt: string; pictures?: Buffer[]; schema: T }): Promise<z.infer<T>> {
  try {
    const data = await ask([...new Set([args.model, env.writingModel])], {
      system_instruction: args.system, input: args.pictures?.length ? [...args.pictures.map((p) => ({ type: "image", mime_type: "image/jpeg", data: p.toString("base64") })), { type: "text", text: args.prompt }] : args.prompt,
      response_format: { type: "text", mime_type: "application/json", schema: forGemini(z.toJSONSchema(args.schema)) },
    });
    const text = outputParts(data, "text").map((part) => part.text ?? "").join("");
    const parsed = args.schema.safeParse(JSON.parse(text));
    if (!parsed.success) throw new Error("unexpected shape");
    return parsed.data;
  } catch (error) {
    if (error instanceof ProviderError) throw new AppError("UPSTREAM", error.code === "PROVIDER_AUTH" ? "The text model is not set up correctly." : "The text model is busy. Try again in a minute.");
    throw new AppError("UPSTREAM", "The text model gave an answer we could not use. Try again.");
  }
}

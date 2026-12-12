import { readFile } from "node:fs/promises";
import { env } from "../env";
import { ProviderError, type Provider, type ProviderJob, type StepResult } from "./types";

const URL_INTERACTIONS = "https://generativelanguage.googleapis.com/v1beta/interactions";
const MODEL = { image: "gemini-nano-banana-3", video: "gemini-omni-1.2-flash" } as const;
const TIMEOUT_MS = 8 * 60_000;

interface Interaction { status?: string; steps?: { type?: string; content?: { type?: string; data?: string; text?: string }[] }[]; error?: { message?: string } }

/** One call to Gemini's Interactions API. Shared with the text features. */
export async function interact(body: Record<string, unknown>, timeoutMs = TIMEOUT_MS): Promise<Interaction> {
  let res: Response;
  try {
    res = await fetch(URL_INTERACTIONS, { method: "POST", signal: AbortSignal.timeout(timeoutMs), headers: { "x-goog-api-key": env.geminiKey, "Content-Type": "application/json", "Api-Revision": "2026-05-20" }, body: JSON.stringify(body) });
  } catch {
    throw new ProviderError("UNREACHABLE", "Google could not be reached", true);
  }
  const data = (await res.json().catch(() => ({}))) as Interaction;
  if (res.status === 429 || res.status >= 500) throw new ProviderError("BUSY", "Google is busy or the key is out of quota", true);
  if (res.status === 401 || res.status === 403) throw new ProviderError("PROVIDER_AUTH", "Google refused our key", false);
  if (!res.ok) throw new ProviderError("REFUSED", data.error?.message?.slice(0, 300) ?? "Google refused this request", false);
  return data;
}

const EMBED_SIZE = 256;
const EMBED_FOR = { document: "RETRIEVAL_DOCUMENT", query: "RETRIEVAL_QUERY" } as const;

/** Turns words into numbers that sit close together when the meanings do. */
export async function embed(text: string, use: keyof typeof EMBED_FOR): Promise<number[]> {
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env.embeddingModel}:embedContent`, { method: "POST", signal: AbortSignal.timeout(20_000), headers: { "x-goog-api-key": env.geminiKey, "Content-Type": "application/json" }, body: JSON.stringify({ content: { parts: [{ text: text.slice(0, 4000) }] }, taskType: EMBED_FOR[use], outputDimensionality: EMBED_SIZE }) });
  } catch {
    throw new ProviderError("UNREACHABLE", "Google could not be reached", true);
  }
  const data = (await res.json().catch(() => ({}))) as { embedding?: { values?: number[] } };
  const values = data.embedding?.values;
  if (!res.ok || values?.length !== EMBED_SIZE) throw new ProviderError("BUSY", "Google could not read those words", true);
  return values;
}

/** The parts of a type that the model produced. */
export function outputParts(data: Interaction, type: string) {
  return (data.steps ?? []).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).filter((c) => c.type === type);
}

export async function googleRequest(job: ProviderJob): Promise<Record<string, unknown>> {
  const images = await Promise.all(job.references.map(async (r) => ({ type: "image", mime_type: r.mime, data: (await readFile(r.path)).toString("base64") })));
  const kind = job.model.kind === "image" ? "image" : "video";
  const format = kind === "image"
    ? { type: "image", mime_type: "image/jpeg", aspect_ratio: job.aspect, image_size: job.model.id === "nano-banana-3-2k" ? "2K" : "1K" }
    : { type: "video", aspect_ratio: job.aspect, duration: `${job.durationSec}s` };
  return { model: MODEL[kind], input: [...images, { type: "text", text: job.prompt }], response_format: format };
}

export const google: Provider = {
  id: "google",
  isConfigured: () => env.geminiKey !== "",

  async submit(job): Promise<StepResult> {
    let data: Interaction;
    try {
      data = await interact(await googleRequest(job));
    } catch (error) {
      if (error instanceof ProviderError && error.code === "REFUSED") return { state: "failed", code: "REFUSED", message: error.message };
      throw error;
    }
    const files = outputParts(data, job.model.kind).filter((part) => part.data);
    if (files.length > 0) return { state: "done", outputs: [{ bytes: Buffer.from(files[0]!.data!, "base64") }] };
    const said = outputParts(data, "text").map((part) => part.text ?? "").join(" ").trim();
    return { state: "failed", code: "NO_OUTPUT", message: said.slice(0, 300) || "The model declined to make this one. Try different wording." };
  },

  poll: async () => ({ state: "failed", code: "LOST", message: "The connection to Google was lost while generating." }),
  cancel: async () => false,
};

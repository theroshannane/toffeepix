import { ASPECTS, MODELS, QUALITIES, type Aspect, type Model, type Quality } from "@/lib/models";
import type { ModelStatus } from "@/client/api";

/** What this page makes. Sounds have their own page. */
export type Kind = "image" | "video";

export interface Settings { kind: Kind; prompt: string; references: string[]; characterIds: string[]; lookId: string; quality: Quality; aspect: Aspect; durationSec: number; count: number; modelId: string; projectId: string }

const BLANK: Settings = { kind: "image", prompt: "", references: [], characterIds: [], lookId: "", quality: "economy", aspect: "1:1", durationSec: 5, count: 1, modelId: "", projectId: "" };

/** Starting settings, from the address when another page sent the person here. */
export function settingsFrom(params: URLSearchParams): Settings {
  const kind: Kind = params.get("kind") === "video" ? "video" : "image";
  const aspect = params.get("aspect");
  return {
    ...BLANK, kind, quality: QUALITIES.find((q) => q === params.get("quality")) ?? BLANK.quality, prompt: (params.get("prompt") ?? "").slice(0, 4000), references: (params.get("ref") ?? "").split(",").filter(Boolean).slice(0, kind === "video" ? 1 : 4),
    characterIds: (params.get("character") ?? "").split(",").filter(Boolean).slice(0, 2), lookId: params.get("look") ?? "",
    aspect: ASPECTS.find((a) => a === aspect) ?? (kind === "video" ? "16:9" : "1:1"), durationSec: Number(params.get("seconds")) || 5, projectId: params.get("project") ?? "",
    // A model named in the address is kept only if it suits these settings; settle() checks.
    modelId: params.get("model") ?? "",
  };
}

/** The models that can be used right now for this kind of work. */
export function modelsFor(kind: Kind, status: ModelStatus[] | undefined): Model[] {
  return MODELS.filter((m) => m.kind === kind && !m.tool && status?.some((s) => s.id === m.id && s.available));
}

export interface Options { aspects: Aspect[]; durations: number[]; maxReferences: number }

/** What can be chosen, given the model picked or all that are connected. */
export function optionsFor(models: Model[], modelId: string): Options {
  const pool = models.filter((m) => !modelId || m.id === modelId);
  return { aspects: ASPECTS.filter((a) => pool.some((m) => m.aspects.includes(a))), durations: [...new Set(pool.flatMap((m) => m.durations))].sort((a, b) => a - b), maxReferences: Math.max(0, ...pool.map((m) => m.maxReferences)) };
}

/** Settings that make sense together, after one of them changed. */
export function settle(next: Settings, models: Model[]): Settings {
  if (models.length === 0) return next;
  const modelId = models.some((m) => m.id === next.modelId) ? next.modelId : "";
  const { aspects, durations, maxReferences } = optionsFor(models, modelId);
  return {
    ...next, modelId, references: next.references.slice(0, maxReferences), aspect: aspects.includes(next.aspect) ? next.aspect : (aspects[0] ?? next.aspect),
    durationSec: durations.length === 0 || durations.includes(next.durationSec) ? next.durationSec : durations[0]!,
  };
}

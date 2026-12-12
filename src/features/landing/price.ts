import { creditsToCharge, creditsToReserve, MODELS, type Kind, type Quality } from "@/lib/models";

export const SAMPLE_SECONDS = 5;

/** The price of one piece, worked out the same way the app does it. */
export function priceOf(kind: Kind, quality: Quality): { credits: number; name: string } {
  const shape = { aspect: kind === "video" ? ("16:9" as const) : ("1:1" as const), durationSec: kind === "video" ? SAMPLE_SECONDS : 0 };
  const cheapest = MODELS.filter((m) => m.kind === kind && m.quality === quality && m.provider !== "sandbox" && !m.tool).map((m) => ({ name: m.name, credits: creditsToCharge(m, shape, null, creditsToReserve(m, shape)) })).sort((a, b) => a.credits - b.credits);
  return cheapest[0]!;
}

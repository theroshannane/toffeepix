import { MODELS, QUALITIES, creditsToReserve, nearestDuration, type Aspect, type AudioUse, type Kind, type Model, type ProviderId, type Quality } from "@/lib/models";

export interface RouteRequest { kind: Kind; quality: Quality; aspect: Aspect; durationSec: number; references: number; use?: AudioUse; chars?: number }
export interface RouteContext {
  available: ReadonlySet<ProviderId>;
  /** Recent share of jobs that finished well, 0 to 1, by model. Unknown models count as fully reliable. */
  successRate: Readonly<Record<string, number>>;
}
export interface Choice { model: Model; credits: number; durationSec: number; reason: string }

const QUALITY_STEP = 100;
const UNRELIABLE = 0.7;
/** Pull toward open-source models: less than one quality step, so it only decides between equals. */
const OPEN_PULL = 40;

/** Models that can do the job, best first. Open-source models win between equals. Sample models appear only when nothing real can. */
export function rankModels(req: RouteRequest, ctx: RouteContext): Choice[] {
  const able = MODELS.filter((m) => !m.tool && m.kind === req.kind && m.use === req.use && ctx.available.has(m.provider) && m.aspects.includes(req.aspect) && m.maxReferences >= req.references);
  const real = able.filter((m) => m.provider !== "sandbox");
  const wanted = QUALITIES.indexOf(req.quality);
  return (real.length > 0 ? real : able)
    .map((model) => {
      const durationSec = nearestDuration(model, req.durationSec);
      const credits = creditsToReserve(model, { aspect: req.aspect, durationSec, chars: req.chars });
      const rate = ctx.successRate[model.id] ?? 1;
      const distance = Math.abs(QUALITIES.indexOf(model.quality) - wanted);
      const score = distance * QUALITY_STEP + (rate < UNRELIABLE ? 2 * QUALITY_STEP : 0) + (1 - rate) * 50 + credits * 0.1 - (model.open ? OPEN_PULL : 0);
      return { choice: { model, credits, durationSec, reason: reasonFor(model, distance, rate) }, score };
    })
    .sort((a, b) => a.score - b.score)
    .map((entry) => entry.choice);
}

function reasonFor(model: Model, distance: number, rate: number): string {
  if (model.provider === "sandbox") return "No AI model is connected yet, so this makes a sample";
  if (rate < UNRELIABLE) return `Failing often right now (${Math.round(rate * 100)}% finishing)`;
  if (distance > 0) return `Closest match available. ${model.blurb}`;
  return model.blurb;
}

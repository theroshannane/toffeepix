/** One credit covers up to this much provider cost, in US dollars. */
export const CREDIT_COST_USD = 0.008;

/** Every plan and pack must keep at least this share of its price after provider costs. */
export const MIN_GROSS_MARGIN = 0.55;

export const creditsFor = (costUsd: number): number => Math.max(1, Math.ceil(costUsd / CREDIT_COST_USD - 1e-9));

export type PlanId = "free" | "creator" | "pro" | "studio" | "business";

export interface Plan {
  id: PlanId;
  name: string;
  forWhom: string;
  usd: number;
  inr: number;
  /** Credits per month. For Free: once, at sign-up. */
  credits: number;
  /** Jobs that may be waiting or running at once. */
  maxActiveJobs: number;
  storageMb: number;
  brands: number;
}

export const PLANS: Record<PlanId, Plan> = {
  free: { id: "free", name: "Free", forWhom: "Try it out", usd: 0, inr: 0, credits: 25, maxActiveJobs: 12, storageMb: 200, brands: 1 },
  creator: { id: "creator", name: "Creator", forWhom: "Individual creators", usd: 7, inr: 599, credits: 350, maxActiveJobs: 12, storageMb: 1000, brands: 2 },
  pro: { id: "pro", name: "Pro", forWhom: "Professional creators", usd: 19, inr: 1699, credits: 1000, maxActiveJobs: 16, storageMb: 3000, brands: 5 },
  studio: { id: "studio", name: "Studio", forWhom: "Freelancers and small agencies", usd: 49, inr: 4399, credits: 2600, maxActiveJobs: 24, storageMb: 8000, brands: 20 },
  business: { id: "business", name: "Business", forWhom: "Growing agencies", usd: 149, inr: 12999, credits: 7500, maxActiveJobs: 48, storageMb: 20000, brands: 100 },
};

export interface Pack { id: string; credits: number; usd: number; inr: number }

export const PACKS: Pack[] = [
  { id: "pack-200", credits: 200, usd: 5, inr: 449 },
  { id: "pack-500", credits: 500, usd: 10, inr: 899 },
  { id: "pack-2000", credits: 2000, usd: 37, inr: 3299 },
];

export interface Sku { id: string; label: string; inr: number; usd: number; credits: number; plan?: PlanId }

export function findSku(id: string): Sku | null {
  const pack = PACKS.find((p) => p.id === id);
  if (pack) return { id, label: `${pack.credits} credits`, inr: pack.inr, usd: pack.usd, credits: pack.credits };
  const planId = id.startsWith("plan-") ? id.slice(5) : "";
  const plan = planId !== "free" && Object.hasOwn(PLANS, planId) ? PLANS[planId as PlanId] : null;
  return plan ? { id, label: `${plan.name}, one month`, inr: plan.inr, usd: plan.usd, credits: plan.credits, plan: plan.id } : null;
}

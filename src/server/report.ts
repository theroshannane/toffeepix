import { and, eq, gt, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { PLANS, type PlanId } from "@/lib/plans";
import { schema, type Db } from "./db/client";

const { assets, creditLots, jobs, payments, usageEvents, users, workspaces } = schema;
/** Only for turning rupee revenue into dollars in the owner's report. */
const INR_PER_USD = Number(process.env.INR_PER_USD ?? 88);
const round = (n: number, places = 2) => Math.round(n * 10 ** places) / 10 ** places;
const num = (value: unknown) => Number(value ?? 0);
const ago = (days: number) => new Date(Date.now() - days * 86_400_000);

/** Seconds the oldest due job has been waiting. A big number means the worker is stuck. */
export async function oldestWaiting(db: Db): Promise<number> {
  const [row] = await db.select({ sec: sql<string>`coalesce(extract(epoch from now() - min(${jobs.nextRunAt})), 0)` }).from(jobs)
    .where(and(inArray(jobs.status, ["queued", "processing"]), sql`(${jobs.lockedUntil} is null or ${jobs.lockedUntil} < now())`));
  return Math.max(0, Math.round(num(row?.sec)));
}

/** The numbers the owner watches. */
export async function ownerReport(db: Db, days = 30) {
  const since = ago(days);
  const count = (n: unknown) => num(n);
  const [people] = await db.select({ all: sql`count(*)`, recent: sql`count(*) filter (where ${users.createdAt} > ${since.toISOString()}::timestamptz)` }).from(users);
  const [work] = await db.select({
    made: sql`count(*) filter (where ${jobs.status} = 'completed')`, failed: sql`count(*) filter (where ${jobs.status} = 'failed')`, active: sql`count(*) filter (where ${jobs.status} in ('queued', 'processing'))`,
    cost: sql`coalesce(sum(${jobs.costMicros}) filter (where ${jobs.status} = 'completed'), 0)`, wasted: sql`coalesce(sum(${jobs.costMicros}) filter (where ${jobs.status} = 'failed' and ${jobs.providerRequestId} is not null), 0)`, credits: sql`coalesce(sum(${jobs.creditsCharged}), 0)`,
  }).from(jobs).where(gt(jobs.createdAt, since));
  const [money] = await db.select({ inr: sql`coalesce(sum(${payments.amountMinor}), 0)`, n: sql`count(*)` }).from(payments).where(and(eq(payments.status, "paid"), gt(payments.paidAt, since)));
  const [approved] = await db.select({ n: sql`count(*)` }).from(assets).where(and(isNotNull(assets.approvedAt), eq(assets.source, "generated"), gt(assets.approvedAt, since)));
  const [stored] = await db.select({ bytes: sql`coalesce(sum(${assets.bytes}), 0)` }).from(assets).where(isNull(assets.deletedAt));
  const [owed] = await db.select({ n: sql`coalesce(sum(${creditLots.remaining}), 0)` }).from(creditLots).where(sql`${creditLots.expiresAt} is null or ${creditLots.expiresAt} > now()`);
  const paying = await db.select({ plan: workspaces.plan, n: sql`count(*)` }).from(workspaces).where(gt(workspaces.planEndsAt, sql`now()`)).groupBy(workspaces.plan);
  const models = await db.select({ modelId: jobs.modelId, made: sql`count(*) filter (where ${jobs.status} = 'completed')`, failed: sql`count(*) filter (where ${jobs.status} = 'failed')`, cost: sql`coalesce(sum(${jobs.costMicros}) filter (where ${jobs.status} = 'completed'), 0)`,
    seconds: sql`percentile_cont(0.5) within group (order by extract(epoch from (${jobs.finishedAt} - ${jobs.startedAt}))) filter (where ${jobs.status} = 'completed' and ${jobs.startedAt} is not null and ${jobs.finishedAt} is not null)`,
    kept: sql`count(distinct ${jobs.id}) filter (where exists (select 1 from ${assets} a where a.job_id = ${jobs.id} and a.approved_at is not null))` }).from(jobs).where(gt(jobs.createdAt, since)).groupBy(jobs.modelId);
  const funnel = await db.select({ name: usageEvents.name, people: sql`count(distinct ${usageEvents.workspaceId})` }).from(usageEvents).where(gt(usageEvents.createdAt, since)).groupBy(usageEvents.name);

  const revenueUsd = num(money?.inr) / 100 / INR_PER_USD;
  const costUsd = (num(work?.cost) + num(work?.wasted)) / 1e6;
  const deliverables = count(approved?.n);
  return {
    days, people: count(people?.all), newPeople: count(people?.recent), made: count(work?.made), failed: count(work?.failed), active: count(work?.active), oldestWaitingSec: await oldestWaiting(db),
    creditsSpent: count(work?.credits), creditsUnspent: count(owed?.n), revenueInr: num(money?.inr) / 100, payments: count(money?.n), costUsd: round(costUsd, 4), revenueUsd: round(revenueUsd),
    grossProfitUsd: round(revenueUsd - costUsd), approved: deliverables, profitPerApprovedUsd: deliverables > 0 ? round((revenueUsd - costUsd) / deliverables, 4) : null, storedMb: round(num(stored?.bytes) / 1024 ** 2, 1),
    paying: paying.map((p) => ({ plan: Object.hasOwn(PLANS, p.plan) ? PLANS[p.plan as PlanId].name : p.plan, n: count(p.n) })),
    models: models.map((m) => ({ id: m.modelId, made: count(m.made), failed: count(m.failed), costUsd: round(num(m.cost) / 1e6, 4), medianSec: m.seconds === null ? null : round(num(m.seconds), 1), approved: count(m.kept) })).sort((a, b) => b.made + b.failed - (a.made + a.failed)),
    funnel: Object.fromEntries(funnel.map((f) => [f.name, count(f.people)])),
  };
}

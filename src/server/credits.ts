import { and, asc, eq, gt, isNull, lte, or, sql } from "drizzle-orm";
import { PLANS } from "@/lib/plans";
import { schema, type Db, type Executor, type Tx } from "./db/client";
import { AppError } from "./errors";

const { creditHolds, creditLots, creditTransactions, workspaces } = schema;
type LotKind = (typeof creditLots.$inferInsert)["kind"];

const RETURNED_LOT_GRACE_DAYS = 7;
const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000);
const spendable = () => and(gt(creditLots.remaining, 0), or(isNull(creditLots.expiresAt), gt(creditLots.expiresAt, sql`now()`)));

/** Every balance change in a workspace waits its turn on the workspace row. */
async function lock(tx: Tx, workspaceId: string): Promise<void> {
  const rows = await tx.select({ id: workspaces.id }).from(workspaces).where(eq(workspaces.id, workspaceId)).for("update");
  if (rows.length === 0) throw new AppError("NOT_FOUND", "Workspace not found");
}

/** The workspace a visitor without an account is in. It has no rows, so nothing can be spent from it. */
export const NOBODY = "00000000-0000-0000-0000-000000000000";

export async function balance(db: Executor, workspaceId: string): Promise<number> {
  // A visitor sees prices against the free credits they would start with.
  if (workspaceId === NOBODY) return PLANS.free.credits;
  const [row] = await db.select({ total: sql<string>`coalesce(sum(${creditLots.remaining}), 0)` }).from(creditLots).where(and(eq(creditLots.workspaceId, workspaceId), spendable()));
  return Number(row?.total ?? 0);
}

/** Adds credits. The same grantKey never lands twice; returns false when it already had. */
export async function grant(tx: Tx, args: { workspaceId: string; amount: number; kind: LotKind; grantKey: string; expiresInDays?: number; note?: string }): Promise<boolean> {
  await lock(tx, args.workspaceId);
  const [lot] = await tx.insert(creditLots).values({
    workspaceId: args.workspaceId, kind: args.kind, amount: args.amount, remaining: args.amount, grantKey: args.grantKey,
    expiresAt: args.expiresInDays ? daysFromNow(args.expiresInDays) : null,
  }).onConflictDoNothing({ target: creditLots.grantKey }).returning();
  if (!lot) return false;
  await tx.insert(creditTransactions).values({ workspaceId: args.workspaceId, type: "grant", amount: args.amount, lotId: lot.id, note: args.note ?? args.kind });
  return true;
}

/** Sets credits aside for a job, taking those that expire soonest first. */
export async function reserve(tx: Tx, workspaceId: string, jobId: string, amount: number): Promise<void> {
  await lock(tx, workspaceId);
  if (amount === 0) return;
  const lots = await tx.select().from(creditLots).where(and(eq(creditLots.workspaceId, workspaceId), spendable())).orderBy(sql`${creditLots.expiresAt} asc nulls last`, asc(creditLots.createdAt));
  const available = lots.reduce((sum, lot) => sum + lot.remaining, 0);
  if (available < amount) throw new AppError("INSUFFICIENT_CREDITS", `This needs ${amount} credits and you have ${available}.`, { needed: amount, available });
  let left = amount;
  for (const lot of lots) {
    if (left === 0) break;
    const take = Math.min(left, lot.remaining);
    await tx.update(creditLots).set({ remaining: lot.remaining - take }).where(eq(creditLots.id, lot.id));
    await tx.insert(creditHolds).values({ jobId, lotId: lot.id, amount: take });
    left -= take;
  }
  await tx.insert(creditTransactions).values({ workspaceId, type: "reserve", amount: -amount, jobId, note: "Set aside for a job" });
}

/**
 * Closes a job's hold: `charge` credits are spent, the rest go back to the lots
 * they came from. Safe to call twice; the second call does nothing.
 */
export async function settle(tx: Tx, workspaceId: string, jobId: string, charge: number, note: string): Promise<number> {
  await lock(tx, workspaceId);
  const holds = await tx.select().from(creditHolds).where(and(eq(creditHolds.jobId, jobId), eq(creditHolds.state, "held")));
  if (holds.length === 0) return 0;
  const held = holds.reduce((sum, hold) => sum + hold.amount, 0);
  const charged = Math.min(Math.max(0, charge), held);
  let owed = charged;
  for (const hold of holds) {
    const spent = Math.min(owed, hold.amount);
    owed -= spent;
    await tx.update(creditHolds).set({ state: spent > 0 ? "settled" : "released" }).where(eq(creditHolds.id, hold.id));
    if (hold.amount > spent) await giveBack(tx, hold.lotId, hold.amount - spent);
  }
  await tx.insert(creditTransactions).values({ workspaceId, type: "settle", amount: 0, jobId, note: `${note}: ${charged} of ${held} credits used` });
  if (held > charged) await tx.insert(creditTransactions).values({ workspaceId, type: "release", amount: held - charged, jobId, note: charged === 0 ? `${note}: all credits returned` : `${note}: unused credits returned` });
  return charged;
}

/** Credits returned to a lot that expired meanwhile stay usable for a few days. */
async function giveBack(tx: Tx, lotId: string, amount: number): Promise<void> {
  const grace = daysFromNow(RETURNED_LOT_GRACE_DAYS).toISOString();
  await tx.update(creditLots).set({
    remaining: sql`${creditLots.remaining} + ${amount}`,
    expiresAt: sql`case when ${creditLots.expiresAt} is not null and ${creditLots.expiresAt} <= now() then ${grace}::timestamptz else ${creditLots.expiresAt} end`,
  }).where(eq(creditLots.id, lotId));
}

/** Writes off lots past their expiry. Run hourly by the worker. */
export async function expireLots(db: Db): Promise<number> {
  return db.transaction(async (tx) => {
    const lots = await tx.select().from(creditLots).where(and(gt(creditLots.remaining, 0), lte(creditLots.expiresAt, sql`now()`))).for("update", { skipLocked: true });
    for (const lot of lots) {
      await tx.update(creditLots).set({ remaining: 0 }).where(eq(creditLots.id, lot.id));
      await tx.insert(creditTransactions).values({ workspaceId: lot.workspaceId, type: "expire", amount: -lot.remaining, lotId: lot.id, note: "Credits expired" });
    }
    return lots.length;
  });
}

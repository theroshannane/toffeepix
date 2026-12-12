import { and, asc, desc, eq, gt, isNull, ne, or, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { findModel } from "@/lib/models";
import { PLANS } from "@/lib/plans";
import { balance } from "../credits";
import { schema } from "../db/client";
import { AppError } from "../errors";
import { isTextModelConnected } from "../llm";
import { limit } from "../ops";
import { checkout, confirm, isPaymentConnected } from "../payments";
import { availableProviders } from "../providers";
import { ownerReport } from "../report";
import { env } from "../env";
import { body, ok, type ApiEnv } from "./base";

const { assets, creditLots, creditTransactions, jobs, payments, workspaces } = schema;

export const money = new Hono<ApiEnv>();

money.get("/me", async (c) => {
  const { db, who } = c.var;
  const [workspace] = await db.select().from(workspaces).where(eq(workspaces.id, who.workspaceId));
  const [used] = await db.select({ bytes: sql<string>`coalesce(sum(${assets.bytes}), 0)` }).from(assets).where(and(eq(assets.workspaceId, who.workspaceId), isNull(assets.deletedAt)));
  const providers = availableProviders();
  return ok(c, {
    user: who.user, isAdmin: who.isAdmin, guest: who.guest === true, balance: await balance(db, who.workspaceId),
    workspace: { name: workspace?.name ?? "", plan: who.plan, planName: PLANS[who.plan].name, planEndsAt: who.plan === "free" ? null : workspace?.planEndsAt },
    storage: { usedMb: Math.round(Number(used?.bytes ?? 0) / 1024 ** 2), totalMb: PLANS[who.plan].storageMb },
    connected: { images: providers.has("fal") || providers.has("google"), text: isTextModelConnected(), payments: isPaymentConnected(), sample: env.sandbox },
  });
});

money.get("/billing", async (c) => {
  const { db, who } = c.var;
  const mine = eq(creditLots.workspaceId, who.workspaceId);
  const lots = await db.select({ kind: creditLots.kind, remaining: creditLots.remaining, amount: creditLots.amount, expiresAt: creditLots.expiresAt }).from(creditLots)
    .where(and(mine, gt(creditLots.remaining, 0), or(isNull(creditLots.expiresAt), gt(creditLots.expiresAt, sql`now()`)))).orderBy(sql`${creditLots.expiresAt} asc nulls last`, asc(creditLots.createdAt));
  // Settling a job moves no credits, so it is left out here.
  const rows = await db.select({ id: creditTransactions.id, type: creditTransactions.type, amount: creditTransactions.amount, note: creditTransactions.note, jobId: creditTransactions.jobId, at: creditTransactions.createdAt, modelId: jobs.modelId, input: jobs.input }).from(creditTransactions)
    .leftJoin(jobs, eq(jobs.id, creditTransactions.jobId)).where(and(eq(creditTransactions.workspaceId, who.workspaceId), ne(creditTransactions.type, "settle"))).orderBy(desc(creditTransactions.createdAt)).limit(100);
  const history = rows.map(({ modelId, input, ...row }) => ({ ...row, note: row.type === "reserve" && modelId ? `${findModel(modelId)?.name ?? modelId}: ${String((input as { prompt?: string }).prompt ?? "").slice(0, 80)}` : row.note }));
  const paid = await db.select({ id: payments.id, sku: payments.sku, amountMinor: payments.amountMinor, currency: payments.currency, status: payments.status, paidAt: payments.paidAt }).from(payments).where(and(eq(payments.workspaceId, who.workspaceId), eq(payments.status, "paid"))).orderBy(desc(payments.paidAt)).limit(50);
  return ok(c, { balance: await balance(db, who.workspaceId), lots, history, payments: paid, isConnected: isPaymentConnected() });
});

money.post("/billing/checkout", async (c) => {
  const { db, who } = c.var;
  const { sku } = await body(c, z.object({ sku: z.string().max(40) }));
  await limit(db, `checkout:${who.workspaceId}`, 20, 3600);
  return ok(c, await checkout(db, who, sku), 201);
});

money.post("/billing/confirm", async (c) => {
  const given = await body(c, z.object({ orderId: z.string().max(80), paymentId: z.string().max(80), signature: z.string().max(200) }));
  return ok(c, { status: await confirm(c.var.db, c.var.who, given) });
});

money.get("/admin/report", async (c) => {
  if (!c.var.who.isAdmin) throw new AppError("NOT_FOUND", "Not found");
  return ok(c, await ownerReport(c.var.db));
});

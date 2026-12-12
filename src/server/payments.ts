import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { findSku } from "@/lib/plans";
import { grant } from "./credits";
import { schema, type Db } from "./db/client";
import { env } from "./env";
import { AppError } from "./errors";
import { audit, track } from "./ops";
import type { Session } from "./session";

const API = "https://api.razorpay.com/v1";
const PLAN_DAYS = 30;
const { payments, workspaces } = schema;

export const isPaymentConnected = () => env.razorpayKeyId !== "" && env.razorpaySecret !== "";

async function razorpay<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20_000),
      headers: { Authorization: `Basic ${Buffer.from(`${env.razorpayKeyId}:${env.razorpaySecret}`).toString("base64")}`, "Content-Type": "application/json" },
    });
  } catch {
    throw new AppError("UPSTREAM", "The payment service could not be reached. You have not been charged.");
  }
  if (!res.ok) throw new AppError("UPSTREAM", "The payment service refused this. You have not been charged.");
  return (await res.json()) as T;
}

/** Starts a payment. The price always comes from our own list, never from the browser. */
export async function checkout(db: Db, who: Session, skuId: string) {
  if (!isPaymentConnected()) throw new AppError("NOT_CONFIGURED", "Payments are not switched on yet.");
  const sku = findSku(skuId);
  if (!sku) throw new AppError("INVALID", "That is not for sale");
  const amountMinor = sku.inr * 100;
  const order = await razorpay<{ id: string }>("/orders", { amount: amountMinor, currency: "INR", notes: { workspace: who.workspaceId, sku: sku.id } });
  await db.insert(payments).values({ workspaceId: who.workspaceId, userId: who.userId, sku: sku.id, amountMinor, currency: "INR", providerOrderId: order.id });
  await track(db, "checkout_started", who, { sku: sku.id });
  return { orderId: order.id, keyId: env.razorpayKeyId, amount: amountMinor, currency: "INR", label: sku.label };
}

const hmac = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("hex");
export function isSigned(secret: string, text: string, signature: string): boolean {
  if (!secret) return false;
  const [a, b] = [Buffer.from(hmac(secret, text)), Buffer.from(signature)];
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Gives what was bought, once, however many times we are told about the payment. */
export async function fulfil(db: Db, orderId: string, paymentId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [payment] = await tx.select().from(payments).where(and(eq(payments.provider, "razorpay"), eq(payments.providerOrderId, orderId))).for("update");
    if (!payment || payment.status === "paid") return;
    const sku = findSku(payment.sku);
    if (!sku) throw new Error(`Paid for something no longer sold: ${payment.sku}`);
    await tx.update(payments).set({ status: "paid", providerPaymentId: paymentId, paidAt: new Date() }).where(eq(payments.id, payment.id));
    const { workspaceId } = payment;
    // The account was deleted while the payment was on its way. The owner must refund it by hand.
    if (!workspaceId) return audit(tx, "payment.no_account", {}, payment.id, { orderId, paymentId });
    await grant(tx, { workspaceId, amount: sku.credits, kind: sku.plan ? "subscription" : "purchased", grantKey: `payment:${payment.id}`, note: sku.label, expiresInDays: sku.plan ? PLAN_DAYS : 365 });
    if (sku.plan) await tx.update(workspaces).set({ plan: sku.plan, planEndsAt: new Date(Date.now() + PLAN_DAYS * 86_400_000) }).where(eq(workspaces.id, workspaceId));
    const who = { workspaceId, userId: payment.userId ?? undefined };
    await audit(tx, "payment.paid", who, payment.id, { sku: sku.id, amountMinor: payment.amountMinor, currency: payment.currency });
    await track(tx, "payment_paid", who, { sku: sku.id });
  });
}

interface RazorpayPayment { id: string; order_id: string; status: string; amount: number; currency: string }

/** The browser says the payment worked. Checked by signature, then with Razorpay itself. */
export async function confirm(db: Db, who: Session, given: { orderId: string; paymentId: string; signature: string }): Promise<"paid" | "pending"> {
  const [payment] = await db.select().from(payments).where(and(eq(payments.providerOrderId, given.orderId), eq(payments.workspaceId, who.workspaceId)));
  if (!payment) throw new AppError("NOT_FOUND", "Payment not found");
  if (payment.status === "paid") return "paid";
  if (!isSigned(env.razorpaySecret, `${given.orderId}|${given.paymentId}`, given.signature)) throw new AppError("INVALID", "This payment could not be verified");
  const real = await razorpay<RazorpayPayment>(`/payments/${encodeURIComponent(given.paymentId)}`);
  if (real.order_id !== given.orderId || real.amount !== payment.amountMinor || real.currency !== payment.currency) throw new AppError("INVALID", "This payment could not be verified");
  if (real.status !== "captured") return "pending";
  await fulfil(db, given.orderId, given.paymentId);
  return "paid";
}

/** Razorpay tells us about a payment. */
export async function handleWebhook(db: Db, raw: string, signature: string): Promise<boolean> {
  if (!isSigned(env.razorpayWebhookSecret, raw, signature)) return false;
  const event = JSON.parse(raw) as { event?: string; payload?: { payment?: { entity?: RazorpayPayment } } };
  const paid = event.payload?.payment?.entity;
  if (event.event !== "payment.captured" || !paid?.order_id) return true;
  const [payment] = await db.select().from(payments).where(eq(payments.providerOrderId, paid.order_id));
  if (payment && payment.amountMinor === paid.amount && payment.currency === paid.currency) await fulfil(db, paid.order_id, paid.id);
  return true;
}

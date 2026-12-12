import { createHmac, randomUUID } from "node:crypto";
import { and, eq, inArray, lt, lte, sql } from "drizzle-orm";
import { MOST_TRIES, RETRY_AFTER_SEC, type EventName } from "@/lib/events";
import { schema, type Db, type Executor } from "./db/client";
import { safePost } from "./safe-fetch";

const { apiLogs, hookDeliveries, hooks } = schema;
const LEASE_SEC = 120;
const KEEP_DAYS = 30;
const TIMEOUT_MS = 10_000;

/** Tells every web address that asked for this event. Written with the change itself, so nothing is told about work that did not happen. */
export async function emit(db: Executor, workspaceId: string, event: EventName, data: Record<string, unknown>): Promise<void> {
  const listening = await db.select({ id: hooks.id, events: hooks.events }).from(hooks).where(and(eq(hooks.workspaceId, workspaceId), eq(hooks.active, true)));
  const wanted = listening.filter((h) => h.events.includes(event));
  if (wanted.length === 0) return;
  await db.insert(hookDeliveries).values(wanted.map((h) => ({ hookId: h.id, event, payload: { id: randomUUID(), event, at: new Date().toISOString(), data } })));
}

/** The signature a receiver checks: HMAC-SHA256 of "timestamp.body" with the hook's secret. */
export const sign = (secret: string, timestamp: string, body: string): string => `v1=${createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")}`;

type Delivery = typeof hookDeliveries.$inferSelect;

/** Takes deliveries that are due and holds them for a while, so two workers never send the same one. */
async function claim(db: Db, max: number): Promise<(Delivery & { url: string; secret: string; active: boolean })[]> {
  return db.transaction(async (tx) => {
    const due = await tx.select({ d: hookDeliveries, url: hooks.url, secret: hooks.secret, active: hooks.active }).from(hookDeliveries).innerJoin(hooks, eq(hooks.id, hookDeliveries.hookId))
      .where(and(eq(hookDeliveries.status, "waiting"), lte(hookDeliveries.nextAt, new Date()))).orderBy(hookDeliveries.nextAt).limit(max).for("update", { of: hookDeliveries, skipLocked: true });
    if (due.length === 0) return [];
    await tx.update(hookDeliveries).set({ nextAt: sql`now() + make_interval(secs => ${LEASE_SEC})` }).where(inArray(hookDeliveries.id, due.map((r) => r.d.id)));
    return due.map((r) => ({ ...r.d, url: r.url, secret: r.secret, active: r.active }));
  });
}

async function send(db: Db, d: Delivery & { url: string; secret: string; active: boolean }): Promise<void> {
  if (!d.active) { await db.update(hookDeliveries).set({ status: "failed" }).where(eq(hookDeliveries.id, d.id)); return; }
  const body = JSON.stringify(d.payload);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const status = await safePost(d.url, body, { timeoutMs: TIMEOUT_MS, headers: { "X-UCI-Event": d.event, "X-UCI-Delivery": d.id, "X-UCI-Timestamp": timestamp, "X-UCI-Signature": sign(d.secret, timestamp, body) } }).then((r) => r.status, () => 0);
  const tries = d.attempts + 1;
  if (status >= 200 && status < 300) { await db.update(hookDeliveries).set({ status: "sent", attempts: tries, answer: status }).where(eq(hookDeliveries.id, d.id)); return; }
  const giveUp = tries >= MOST_TRIES;
  await db.update(hookDeliveries).set({ status: giveUp ? "failed" : "waiting", attempts: tries, answer: status || null, nextAt: new Date(Date.now() + (RETRY_AFTER_SEC[tries - 1] ?? 0) * 1000) }).where(eq(hookDeliveries.id, d.id));
}

/** Sends what is due. Returns how many were tried. */
export async function deliverHooks(db: Db, max = 20): Promise<number> {
  const due = await claim(db, max);
  await Promise.all(due.map((d) => send(db, d).catch((error) => console.error("hook delivery failed", d.id, error))));
  return due.length;
}

/** Clears old request logs and deliveries. */
export async function pruneDeveloperLogs(db: Db): Promise<void> {
  const before = new Date(Date.now() - KEEP_DAYS * 86_400_000);
  await db.delete(apiLogs).where(lt(apiLogs.createdAt, before));
  await db.delete(hookDeliveries).where(and(lt(hookDeliveries.createdAt, before), inArray(hookDeliveries.status, ["sent", "failed"])));
}

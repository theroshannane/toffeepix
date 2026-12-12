import { and, count, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { EVENT_NAMES, type EventName } from "@/lib/events";
import { schema, type Db } from "../db/client";
import { AppError } from "../errors";
import { newApiKey } from "../keys";
import { audit, limit } from "../ops";
import { assertPostable } from "../safe-fetch";
import type { Session } from "../session";
import { newToken } from "../tokens";
import { body, idParam, ok, type ApiEnv } from "./base";

const { apiKeys, apiLogs, hookDeliveries, hooks, users } = schema;
const MOST_KEYS = 20;
const MOST_HOOKS = 10;
const DAY = 86_400_000;

export const developers = new Hono<ApiEnv>();

const runs = (who: Session) => who.role === "owner" || who.role === "admin";

/* ---------- Keys ---------- */

developers.get("/developers/keys", async (c) => {
  const { db, who } = c.var;
  const rows = await db.select({ id: apiKeys.id, name: apiKeys.name, hint: apiKeys.hint, test: apiKeys.test, readOnly: apiKeys.readOnly, lastUsedAt: apiKeys.lastUsedAt, revokedAt: apiKeys.revokedAt, createdAt: apiKeys.createdAt, by: users.name, mine: sql<boolean>`${apiKeys.userId} = ${who.userId}` })
    .from(apiKeys).innerJoin(users, eq(users.id, apiKeys.userId)).where(eq(apiKeys.workspaceId, who.workspaceId)).orderBy(desc(apiKeys.createdAt)).limit(50);
  return ok(c, rows);
});

developers.post("/developers/keys", async (c) => {
  const { db, who } = c.var;
  const want = await body(c, z.object({ name: z.string().trim().min(1, "Give the key a name").max(60), test: z.boolean().default(false), readOnly: z.boolean().default(false) }));
  await limit(db, `make-key:${who.workspaceId}`, 20, 86_400);
  const [have] = await db.select({ n: count() }).from(apiKeys).where(and(eq(apiKeys.workspaceId, who.workspaceId), isNull(apiKeys.revokedAt)));
  if ((have?.n ?? 0) >= MOST_KEYS) throw new AppError("CONFLICT", `A workspace can have ${MOST_KEYS} keys. Turn one off first.`);
  const { key, hash, hint } = newApiKey(want.test);
  const [row] = await db.insert(apiKeys).values({ workspaceId: who.workspaceId, userId: who.userId, name: want.name, keyHash: hash, hint, test: want.test, readOnly: want.readOnly }).returning();
  await audit(db, "key.made", who, row!.id, { test: want.test, readOnly: want.readOnly });
  return ok(c, { id: row!.id, key }, 201);
});

developers.delete("/developers/keys/:id", async (c) => {
  const { db, who } = c.var;
  const [row] = await db.select().from(apiKeys).where(and(eq(apiKeys.id, idParam(c)), eq(apiKeys.workspaceId, who.workspaceId)));
  if (!row) throw new AppError("NOT_FOUND", "Key not found");
  if (row.userId !== who.userId && !runs(who)) throw new AppError("FORBIDDEN", "Only the person who made it, or an admin, can turn it off.");
  await db.update(apiKeys).set({ revokedAt: new Date() }).where(and(eq(apiKeys.id, row.id), isNull(apiKeys.revokedAt)));
  await audit(db, "key.turned_off", who, row.id);
  return ok(c, { revoked: true });
});

/** Requests made with this workspace's keys: by day, and the latest ones. */
developers.get("/developers/usage", async (c) => {
  const { db, who } = c.var;
  const since = new Date(Date.now() - 14 * DAY);
  const mine = and(eq(apiLogs.workspaceId, who.workspaceId), gt(apiLogs.createdAt, since));
  const daily = await db.select({ day: sql<string>`to_char(date_trunc('day', ${apiLogs.createdAt}), 'YYYY-MM-DD')`, ok: sql<number>`count(*) filter (where ${apiLogs.status} < 400)::int`, bad: sql<number>`count(*) filter (where ${apiLogs.status} >= 400)::int` })
    .from(apiLogs).where(mine).groupBy(sql`1`).orderBy(sql`1`);
  const latest = await db.select({ id: apiLogs.id, method: apiLogs.method, path: apiLogs.path, status: apiLogs.status, tookMs: apiLogs.tookMs, at: apiLogs.createdAt, key: apiKeys.name }).from(apiLogs).leftJoin(apiKeys, eq(apiKeys.id, apiLogs.keyId)).where(mine).orderBy(desc(apiLogs.createdAt)).limit(50);
  return ok(c, { daily, latest });
});

/* ---------- Web addresses told when things happen ---------- */

const Events = z.array(z.enum(EVENT_NAMES as [EventName, ...EventName[]])).min(1, "Choose at least one event").max(EVENT_NAMES.length);
const show = (h: typeof hooks.$inferSelect) => ({ id: h.id, url: h.url, events: h.events, active: h.active, createdAt: h.createdAt });

function assertRuns(who: Session): void { if (!runs(who)) throw new AppError("FORBIDDEN", "Only the owner or an admin can do that."); }
async function ownHook(db: Db, workspaceId: string, id: string) {
  const [row] = await db.select().from(hooks).where(and(eq(hooks.id, id), eq(hooks.workspaceId, workspaceId)));
  if (!row) throw new AppError("NOT_FOUND", "Web address not found");
  return row;
}

developers.get("/developers/hooks", async (c) => {
  const { db, who } = c.var;
  const rows = await db.select().from(hooks).where(eq(hooks.workspaceId, who.workspaceId)).orderBy(desc(hooks.createdAt));
  const tally = rows.length === 0 ? [] : await db.select({ hookId: hookDeliveries.hookId, sent: sql<number>`count(*) filter (where ${hookDeliveries.status} = 'sent')::int`, failed: sql<number>`count(*) filter (where ${hookDeliveries.status} = 'failed')::int`, waiting: sql<number>`count(*) filter (where ${hookDeliveries.status} = 'waiting')::int` })
    .from(hookDeliveries).innerJoin(hooks, eq(hooks.id, hookDeliveries.hookId)).where(eq(hooks.workspaceId, who.workspaceId)).groupBy(hookDeliveries.hookId);
  return ok(c, rows.map((h) => ({ ...show(h), ...(tally.find((t) => t.hookId === h.id) ?? { sent: 0, failed: 0, waiting: 0 }) })));
});

developers.post("/developers/hooks", async (c) => {
  const { db, who } = c.var;
  assertRuns(who);
  const want = await body(c, z.object({ url: z.string().trim().max(500), events: Events }));
  assertPostable(want.url);
  const [have] = await db.select({ n: count() }).from(hooks).where(eq(hooks.workspaceId, who.workspaceId));
  if ((have?.n ?? 0) >= MOST_HOOKS) throw new AppError("CONFLICT", `A workspace can have ${MOST_HOOKS} web addresses.`);
  const secret = `whsec_${newToken().token}`;
  const [row] = await db.insert(hooks).values({ workspaceId: who.workspaceId, url: want.url, events: want.events, secret }).returning();
  await audit(db, "hook.made", who, row!.id, { url: new URL(want.url).host });
  return ok(c, { ...show(row!), secret }, 201);
});

developers.patch("/developers/hooks/:id", async (c) => {
  const { db, who } = c.var;
  assertRuns(who);
  const hook = await ownHook(db, who.workspaceId, idParam(c));
  const want = await body(c, z.object({ events: Events.optional(), active: z.boolean().optional() }));
  const [saved] = await db.update(hooks).set(want).where(eq(hooks.id, hook.id)).returning();
  return ok(c, show(saved!));
});

developers.delete("/developers/hooks/:id", async (c) => {
  const { db, who } = c.var;
  assertRuns(who);
  const hook = await ownHook(db, who.workspaceId, idParam(c));
  await db.delete(hooks).where(eq(hooks.id, hook.id));
  return ok(c, { deleted: true });
});

/** Sends a made-up event now, to check the address works. */
developers.post("/developers/hooks/:id/test", async (c) => {
  const { db, who } = c.var;
  assertRuns(who);
  const hook = await ownHook(db, who.workspaceId, idParam(c));
  await limit(db, `hook-test:${hook.id}`, 10, 3600);
  const event = hook.events[0] as EventName;
  await db.insert(hookDeliveries).values({ hookId: hook.id, event, payload: { id: crypto.randomUUID(), event, at: new Date().toISOString(), test: true, data: { note: "A test from ToffeePix. Nothing happened." } } });
  return ok(c, { queued: true });
});

developers.get("/developers/hooks/:id/deliveries", async (c) => {
  const { db, who } = c.var;
  const hook = await ownHook(db, who.workspaceId, idParam(c));
  const rows = await db.select({ id: hookDeliveries.id, event: hookDeliveries.event, status: hookDeliveries.status, attempts: hookDeliveries.attempts, answer: hookDeliveries.answer, at: hookDeliveries.createdAt }).from(hookDeliveries).where(eq(hookDeliveries.hookId, hook.id)).orderBy(desc(hookDeliveries.createdAt)).limit(30);
  return ok(c, rows);
});

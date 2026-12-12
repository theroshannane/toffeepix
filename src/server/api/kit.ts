import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { ASPECTS } from "@/lib/models";
import { PLANS } from "@/lib/plans";
import { findScene } from "@/lib/products";
import { findTool } from "@/lib/tools";
import { balance } from "../credits";
import { schema, type Db } from "../db/client";
import { assertReady, family, planEdit } from "../edits";
import { AppError } from "../errors";
import { createJob, pick, type Job, type NewJob } from "../jobs";
import { photograph, readLook, type Look, type Product } from "../looks";
import { limit, track } from "../ops";
import { assertRoom } from "../storage";
import { body, Id, idParam, ok, type ApiEnv } from "./base";
import { listJobs, ownAsset, showAsset, showJob } from "./work";

const { assets, jobs, looks, products } = schema;
const HOUR = 3600;
export const MOST_LOOKS = 100;
const MOST = MOST_LOOKS;

export const kit = new Hono<ApiEnv>();

/* ---------- Editing a file ---------- */

const AnyQuality = z.enum(["economy", "standard", "premium"]).default("standard");
const Edit = z.object({
  tool: z.string().max(30).refine((id) => findTool(id) !== undefined, "That tool does not exist"), assetId: Id, words: z.string().trim().max(2000).default(""), quality: AnyQuality,
  aspect: z.enum(ASPECTS).optional(), seconds: z.number().int().min(1).max(15).optional(), maskId: Id.optional(), otherId: Id.optional(), agreed: z.boolean().default(false),
});

kit.post("/edits/price", async (c) => {
  const { db, who } = c.var;
  const ask = await body(c, Edit);
  const job = await planEdit(db, who.workspaceId, ask, { quoting: true });
  const { model, credits } = await pick(db, job);
  const have = await balance(db, who.workspaceId);
  return ok(c, { model: model.name, credits, balance: have, enough: credits <= have, durationSec: job.durationSec });
});

kit.post("/edits", async (c) => {
  const { db, who } = c.var;
  const { idempotencyKey, ...ask } = await body(c, Edit.extend({ idempotencyKey: z.string().min(8).max(80) }));
  assertReady(ask);
  await limit(db, `jobs:${who.workspaceId}`, 120, HOUR);
  await assertRoom(db, who.workspaceId, PLANS[who.plan].storageMb);
  const planned = await planEdit(db, who.workspaceId, ask);
  const job = await db.transaction((tx) => createJob(tx, who, { ...planned, idempotencyKey }));
  await track(db, "file_edited", who, { tool: ask.tool });
  return ok(c, showJob(job, null), 201);
});

kit.get("/assets/:id/versions", async (c) => {
  const { db, who } = c.var;
  const asset = await ownAsset(db, who.workspaceId, idParam(c));
  return ok(c, (await family(db, asset)).filter((a) => a.source !== "helper").map(showAsset));
});

/* ---------- Looks ---------- */

const Color = z.string().regex(/^#[0-9a-f]{6}$/i, "Use a colour such as #1d4ed8");
const LookFields = z.object({ name: z.string().trim().min(1, "Give the look a name").max(60), words: z.string().trim().min(3, "Describe the look").max(800), colors: z.array(Color).max(6).default([]), references: z.array(Id).max(3).default([]) });
const showLook = (l: Look) => ({ id: l.id, name: l.name, words: l.words, colors: l.colors, references: l.references });

async function ownPictures(db: Db, workspaceId: string, ids: string[]) {
  if (ids.length === 0) return [];
  const found = await db.select().from(assets).where(and(inArray(assets.id, ids), eq(assets.workspaceId, workspaceId), eq(assets.kind, "image"), isNull(assets.deletedAt)));
  if (found.length !== new Set(ids).size) throw new AppError("NOT_FOUND", "A picture is missing");
  return ids.map((id) => found.find((f) => f.id === id)!);
}

async function living(db: Db, workspaceId: string, ids: string[]): Promise<Set<string>> {
  const rows = ids.length === 0 ? [] : await db.select({ id: assets.id }).from(assets).where(and(inArray(assets.id, ids), eq(assets.workspaceId, workspaceId), isNull(assets.deletedAt)));
  return new Set(rows.map((r) => r.id));
}

kit.get("/looks", async (c) => {
  const { db, who } = c.var;
  const rows = await db.select().from(looks).where(eq(looks.workspaceId, who.workspaceId)).orderBy(desc(looks.createdAt)).limit(MOST);
  const alive = await living(db, who.workspaceId, rows.flatMap((r) => r.references));
  return ok(c, rows.map((r) => showLook({ ...r, references: r.references.filter((id) => alive.has(id)) })));
});

kit.post("/looks", async (c) => {
  const { db, who } = c.var;
  const fields = await body(c, LookFields);
  await ownPictures(db, who.workspaceId, fields.references);
  const have = await db.select({ n: sql<number>`count(*)::int` }).from(looks).where(eq(looks.workspaceId, who.workspaceId));
  if ((have[0]?.n ?? 0) >= MOST) throw new AppError("CONFLICT", `You can keep ${MOST} looks. Delete one first.`);
  const [made] = await db.insert(looks).values({ ...fields, workspaceId: who.workspaceId }).returning();
  await track(db, "look_saved", who);
  return ok(c, showLook(made!), 201);
});

kit.post("/looks/read", async (c) => {
  const { db, who } = c.var;
  const { references } = await body(c, z.object({ references: z.array(Id).min(1, "Choose a picture").max(4) }));
  await limit(db, `looks:${who.workspaceId}`, 40, HOUR);
  const pictures = await ownPictures(db, who.workspaceId, references);
  return ok(c, await readLook(pictures.map((p) => p.storageKey)));
});

const mine = (table: typeof looks | typeof products, id: string, workspaceId: string) => and(eq(table.id, id), eq(table.workspaceId, workspaceId));

kit.put("/looks/:id", async (c) => {
  const { db, who } = c.var;
  const fields = await body(c, LookFields);
  await ownPictures(db, who.workspaceId, fields.references);
  const [saved] = await db.update(looks).set(fields).where(mine(looks, idParam(c), who.workspaceId)).returning();
  if (!saved) throw new AppError("NOT_FOUND", "Look not found");
  return ok(c, showLook(saved));
});

kit.delete("/looks/:id", async (c) => {
  const [gone] = await c.var.db.delete(looks).where(mine(looks, idParam(c), c.var.who.workspaceId)).returning();
  if (!gone) throw new AppError("NOT_FOUND", "Look not found");
  return ok(c, { deleted: true });
});

/* ---------- Products ---------- */

const ProductFields = z.object({ name: z.string().trim().min(1, "Give the product a name").max(120), facts: z.string().trim().max(2000).default(""), references: z.array(Id).max(4).default([]) });
const showProduct = (p: Product) => ({ id: p.id, name: p.name, facts: p.facts, references: p.references, updatedAt: p.updatedAt });

async function ownProduct(db: Db, workspaceId: string, id: string): Promise<Product> {
  const [found] = await db.select().from(products).where(mine(products, id, workspaceId));
  if (!found) throw new AppError("NOT_FOUND", "Product not found");
  const alive = await living(db, workspaceId, found.references);
  return { ...found, references: found.references.filter((ref) => alive.has(ref)) };
}

kit.get("/products", async (c) => {
  const { db, who } = c.var;
  const rows = await db.select().from(products).where(eq(products.workspaceId, who.workspaceId)).orderBy(desc(products.updatedAt)).limit(MOST);
  const alive = await living(db, who.workspaceId, rows.flatMap((r) => r.references));
  return ok(c, rows.map((r) => showProduct({ ...r, references: r.references.filter((id) => alive.has(id)) })));
});

kit.post("/products", async (c) => {
  const { db, who } = c.var;
  const fields = await body(c, ProductFields);
  await ownPictures(db, who.workspaceId, fields.references);
  const have = await db.select({ n: sql<number>`count(*)::int` }).from(products).where(eq(products.workspaceId, who.workspaceId));
  if ((have[0]?.n ?? 0) >= MOST) throw new AppError("CONFLICT", `You can keep ${MOST} products. Delete one first.`);
  const [made] = await db.insert(products).values({ ...fields, workspaceId: who.workspaceId }).returning();
  await track(db, "product_created", who);
  return ok(c, showProduct(made!), 201);
});

kit.get("/products/:id", async (c) => {
  const { db, who } = c.var;
  const product = await ownProduct(db, who.workspaceId, idParam(c));
  return ok(c, { ...showProduct(product), jobs: await listJobs(db, and(eq(jobs.workspaceId, who.workspaceId), sql`${jobs.input}->>'productId' = ${product.id}`), 60) });
});

kit.put("/products/:id", async (c) => {
  const { db, who } = c.var;
  const before = await ownProduct(db, who.workspaceId, idParam(c));
  const fields = await body(c, ProductFields);
  await ownPictures(db, who.workspaceId, fields.references);
  const [saved] = await db.update(products).set({ ...fields, updatedAt: new Date() }).where(eq(products.id, before.id)).returning();
  return ok(c, showProduct(saved!));
});

kit.delete("/products/:id", async (c) => {
  const [gone] = await c.var.db.delete(products).where(mine(products, idParam(c), c.var.who.workspaceId)).returning();
  if (!gone) throw new AppError("NOT_FOUND", "Product not found");
  return ok(c, { deleted: true });
});

const Shots = z.object({ scenes: z.array(z.string().max(30)).max(10).default([]), own: z.string().trim().max(500).default(""), extra: z.string().trim().max(500).default(""), quality: AnyQuality, projectId: Id.nullish() });

/** One picture for each place chosen. */
function shots(product: Product, ask: z.infer<typeof Shots>): Omit<NewJob, "idempotencyKey">[] {
  if (product.references.length === 0) throw new AppError("INVALID", "Add a photo of the product first.");
  const places = ask.scenes.map((id) => { const scene = findScene(id); if (!scene) throw new AppError("INVALID", "That scene does not exist."); return scene; });
  const all = [...places, ...(ask.own ? [{ name: ask.own, prompt: ask.own, aspect: "1:1" as const }] : [])];
  if (all.length === 0) throw new AppError("INVALID", "Choose at least one scene.");
  return all.map((scene) => ({ kind: "image", quality: ask.quality, prompt: `${product.name}: ${scene.name}`, title: `${product.name}, ${scene.name}`, sent: photograph(product, scene.prompt, ask.extra), aspect: scene.aspect, durationSec: 0, references: product.references, productId: product.id, projectId: ask.projectId ?? null }));
}

kit.post("/products/:id/price", async (c) => {
  const { db, who } = c.var;
  const list = shots(await ownProduct(db, who.workspaceId, idParam(c)), await body(c, Shots));
  const prices = await Promise.all(list.map((job) => pick(db, job)));
  const [total, have] = [prices.reduce((sum, p) => sum + p.credits, 0), await balance(db, who.workspaceId)];
  return ok(c, { total, balance: have, enough: total <= have, count: list.length });
});

kit.post("/products/:id/shots", async (c) => {
  const { db, who } = c.var;
  const { idempotencyKey, ...ask } = await body(c, Shots.extend({ idempotencyKey: z.string().min(8).max(80) }));
  const list = shots(await ownProduct(db, who.workspaceId, idParam(c)), ask);
  await limit(db, `jobs:${who.workspaceId}`, 120, HOUR);
  await assertRoom(db, who.workspaceId, PLANS[who.plan].storageMb);
  const made = await db.transaction(async (tx) => {
    const rows: Job[] = [];
    for (const [i, job] of list.entries()) rows.push(await createJob(tx, who, { ...job, idempotencyKey: `${idempotencyKey}:${i}` }));
    return rows;
  });
  return ok(c, made.map((job) => showJob(job, null)), 201);
});

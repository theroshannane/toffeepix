import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { copyOf, FORMAT_IDS, FORMATS, MAX_PAGES, NO_COPY, type DesignSet, type FormatId, type Page } from "@/lib/design";
import { newPage } from "@/lib/layouts";
import { PLANS } from "@/lib/plans";
import { findModel } from "@/lib/models";
import { balance } from "../credits";
import { schema, type Db } from "../db/client";
import { DesignShape, draftDesign, rewrite, styleFrom } from "../designs";
import { AppError } from "../errors";
import { createJob, chooseFor, type Job, type NewJob } from "../jobs";
import { dress, findLook, photograph } from "../looks";
import { limit, track } from "../ops";
import { assertRoom } from "../storage";
import type { PlanContent } from "../planner";
import type { Session } from "../session";
import { body, Id, idParam, ok, type ApiEnv } from "./base";
import { listJobs, showJob } from "./work";

const { assets, brands, designs, jobs, plans, products } = schema;
type Row = typeof designs.$inferSelect;
const HOUR = 3600;
const MOST = 200;
const MOST_JOBS = 300;
const contentOf = (row: Pick<Row, "content">) => row.content as unknown as DesignSet;
const stored = (set: DesignSet) => set as unknown as Record<string, unknown>;

export const studio = new Hono<ApiEnv>();

async function own(db: Db, workspaceId: string, id: string): Promise<Row> {
  const [row] = await db.select().from(designs).where(and(eq(designs.id, id), eq(designs.workspaceId, workspaceId)));
  if (!row) throw new AppError("NOT_FOUND", "Design not found");
  return row;
}

const one = async <T>(rows: Promise<T[]>, what: string): Promise<T> => { const [row] = await rows; if (!row) throw new AppError("NOT_FOUND", `${what} not found`); return row; };
const ownBrand = (db: Db, ws: string, id: string | null | undefined): Promise<typeof brands.$inferSelect | null> => (id ? one(db.select().from(brands).where(and(eq(brands.id, id), eq(brands.workspaceId, ws))), "Brand") : Promise.resolve(null));
const ownProduct = (db: Db, ws: string, id: string | null | undefined) => (id ? one(db.select().from(products).where(and(eq(products.id, id), eq(products.workspaceId, ws))), "Product") : Promise.resolve(null));

/** Facts the writer may use. */
function notesFrom(product: typeof products.$inferSelect | null, campaign: PlanContent | null): string {
  const about = product ? `Product: ${product.name}\nTrue facts about it: ${product.facts || "none given"}` : "";
  const plan = campaign ? `Campaign: ${campaign.title}. ${campaign.summary}\nAudience: ${campaign.audience}\n${campaign.campaign ? `Positioning: ${campaign.campaign.positioning}\nIdeas: ${JSON.stringify(campaign.campaign.concepts)}\nFacts: ${campaign.campaign.factsUsed.join("; ")}` : ""}` : "";
  return [about, plan].filter(Boolean).join("\n\n");
}

/** Every picture a design uses must belong to the workspace. Deleted ones are let through and simply not drawn. */
async function assertOwnPictures(db: Db, workspaceId: string, set: DesignSet): Promise<void> {
  const ids = [...new Set([...set.pages.flatMap((p) => p.layers.flatMap((l) => (l.kind === "picture" && l.assetId ? [l.assetId] : []))), ...(set.style.logoId ? [set.style.logoId] : [])])];
  if (ids.length === 0) return;
  const found = await db.select({ id: assets.id, workspaceId: assets.workspaceId }).from(assets).where(inArray(assets.id, ids));
  if (found.some((a) => a.workspaceId !== workspaceId)) throw new AppError("NOT_FOUND", "A picture is missing");
}

studio.get("/designs", async (c) => {
  const { db, who } = c.var;
  const rows = await db.select().from(designs).where(eq(designs.workspaceId, who.workspaceId)).orderBy(desc(designs.updatedAt)).limit(MOST);
  const made = rows.length === 0 ? [] : await db.selectDistinctOn([jobs.designId, sql`${jobs.input}->>'pageId'`], { designId: jobs.designId, pageId: sql<string>`${jobs.input}->>'pageId'`, assetId: assets.id })
    .from(jobs).innerJoin(assets, and(eq(assets.jobId, jobs.id), isNull(assets.deletedAt))).where(and(inArray(jobs.designId, rows.map((r) => r.id)), eq(jobs.status, "completed"))).orderBy(jobs.designId, sql`${jobs.input}->>'pageId'`, desc(jobs.createdAt));
  return ok(c, rows.map((r) => {
    const { pages, style } = contentOf(r);
    const first = pages[0] ?? null;
    return { id: r.id, title: r.title, updatedAt: r.updatedAt, count: pages.length, first, style, picture: made.find((m) => m.designId === r.id && m.pageId === first?.id)?.assetId ?? null };
  }));
});

const NewDesign = z.object({
  words: z.string().trim().max(4000).default(""), format: z.enum(FORMAT_IDS as [FormatId, ...FormatId[]]).default("portrait"), count: z.number().int().min(1).max(20).default(6), language: z.string().trim().min(2).max(40).default("English"),
  brandId: Id.nullish(), productId: Id.nullish(), planId: Id.nullish(), lookId: Id.nullish(), projectId: Id.nullish(), empty: z.boolean().default(false),
});

studio.post("/designs", async (c) => {
  const { db, who } = c.var;
  const ask = await body(c, NewDesign);
  if (!ask.empty && ask.words.length < 6) throw new AppError("INVALID", "Say a little more about what you want");
  await limit(db, `designs:${who.workspaceId}`, 40, HOUR);
  const [have] = await db.select({ n: sql<number>`count(*)::int` }).from(designs).where(eq(designs.workspaceId, who.workspaceId));
  if ((have?.n ?? 0) >= MOST) throw new AppError("CONFLICT", `You can keep ${MOST} designs. Delete one first.`);
  const [brand, product] = [await ownBrand(db, who.workspaceId, ask.brandId), await ownProduct(db, who.workspaceId, ask.productId)];
  if (ask.lookId) await findLook(db, who.workspaceId, ask.lookId);
  const plan = ask.planId ? await one(db.select().from(plans).where(and(eq(plans.id, ask.planId), eq(plans.workspaceId, who.workspaceId))), "Campaign") : null;
  if (ask.projectId) await one(db.select({ id: schema.projects.id }).from(schema.projects).where(and(eq(schema.projects.id, ask.projectId), eq(schema.projects.workspaceId, who.workspaceId))), "Project");
  const style = styleFrom(brand);
  const made = ask.empty ? { title: "New design", pages: [newPage(ask.format, style, "split", { ...NO_COPY, headline: "Your headline", body: "Say one thing about it." }, "Page 1")] }
    : await draftDesign({ words: ask.words, format: ask.format, count: ask.count, language: ask.language, notes: notesFrom(product, plan ? (plan.content as unknown as PlanContent) : null) }, style, brand);
  const content: DesignSet = { brief: ask.words, style, brandId: brand?.id ?? null, productId: product?.id ?? null, lookId: ask.lookId ?? null, pages: made.pages } as DesignSet;
  const [row] = await db.insert(designs).values({ workspaceId: who.workspaceId, userId: who.userId, projectId: ask.projectId ?? plan?.projectId ?? null, title: made.title, content: stored(content) }).returning();
  await track(db, "design_created", who, { pages: made.pages.length });
  return ok(c, { id: row!.id }, 201);
});

async function show(db: Db, row: Row, who: Session) {
  return { id: row.id, title: row.title, projectId: row.projectId, content: contentOf(row), jobs: await listJobs(db, eq(jobs.designId, row.id), MOST_JOBS), balance: await balance(db, who.workspaceId) };
}

studio.get("/designs/:id", async (c) => ok(c, await show(c.var.db, await own(c.var.db, c.var.who.workspaceId, idParam(c)), c.var.who)));

studio.put("/designs/:id", async (c) => {
  const { db, who } = c.var;
  const row = await own(db, who.workspaceId, idParam(c));
  const { title, content } = await body(c, z.object({ title: z.string().trim().min(1).max(80).optional(), content: DesignShape.optional() }));
  if (content) await assertOwnPictures(db, who.workspaceId, content);
  await db.update(designs).set({ ...(title ? { title } : {}), ...(content ? { content: stored(content) } : {}), updatedAt: new Date() }).where(eq(designs.id, row.id));
  return ok(c, { saved: true });
});

studio.delete("/designs/:id", async (c) => {
  const row = await own(c.var.db, c.var.who.workspaceId, idParam(c));
  await c.var.db.delete(designs).where(eq(designs.id, row.id));
  return ok(c, { deleted: true });
});

/** New wordings for one page. They come back to be chosen from, and nothing is changed here. */
studio.post("/designs/:id/rewrite", async (c) => {
  const { db, who } = c.var;
  const row = await own(db, who.workspaceId, idParam(c));
  const ask = await body(c, z.object({ pageId: z.string().max(40), ask: z.string().trim().max(500).default(""), count: z.number().int().min(1).max(4).default(3) }));
  await limit(db, `rewrite:${who.workspaceId}`, 80, HOUR);
  const set = contentOf(row);
  const page = set.pages.find((p) => p.id === ask.pageId);
  if (!page) throw new AppError("NOT_FOUND", "Page not found");
  const product = await ownProduct(db, who.workspaceId, set.productId).catch(() => null);
  return ok(c, await rewrite(copyOf(page), page.layout, ask.ask, ask.count, `${set.brief}\n${notesFrom(product, null)}`));
});

/* ---------- Pictures ---------- */

const Pictures = z.object({ pageIds: z.array(z.string().max(40)).min(1, "Choose a page").max(MAX_PAGES), quality: z.enum(["economy", "standard", "premium"]).default("standard") });

async function pictureJobs(db: Db, who: Session, row: Row, ask: z.infer<typeof Pictures>): Promise<Omit<NewJob, "idempotencyKey">[]> {
  const set = contentOf(row);
  const pages = ask.pageIds.map((id) => set.pages.find((p) => p.id === id)).filter((p): p is Page => p !== undefined && p.picturePrompt.trim().length >= 3);
  if (pages.length === 0) throw new AppError("INVALID", "Say what the picture should show first.");
  const product = await ownProduct(db, who.workspaceId, set.productId).catch(() => null);
  const look = set.lookId ? await findLook(db, who.workspaceId, set.lookId).catch(() => null) : null;
  return Promise.all(pages.map(async (page) => {
    const start: Omit<NewJob, "idempotencyKey"> = { kind: "image", quality: ask.quality, prompt: page.picturePrompt, title: page.name, sent: product && product.references.length > 0 ? photograph(product, page.picturePrompt, "") : `${page.picturePrompt}\n\nNo words, letters or logos anywhere in the picture.`, aspect: FORMATS[page.format].aspect, durationSec: 0, references: product?.references ?? [], designId: row.id, pageId: page.id, projectId: row.projectId };
    if (!look) return start;
    const dressed = dress({ prompt: start.prompt, sent: start.sent, references: start.references, kind: "image" }, look, findModel((await chooseFor(db, start)).model.id)?.maxReferences ?? 0);
    return { ...start, ...dressed };
  }));
}

studio.post("/designs/:id/pictures/price", async (c) => {
  const { db, who } = c.var;
  const list = await pictureJobs(db, who, await own(db, who.workspaceId, idParam(c)), await body(c, Pictures));
  const prices = await Promise.all(list.map((job) => chooseFor(db, job)));
  const [total, have] = [prices.reduce((sum, p) => sum + p.credits, 0), await balance(db, who.workspaceId)];
  return ok(c, { total, balance: have, enough: total <= have, count: list.length });
});

studio.post("/designs/:id/pictures", async (c) => {
  const { db, who } = c.var;
  const { idempotencyKey, ...ask } = await body(c, Pictures.extend({ idempotencyKey: z.string().min(8).max(80) }));
  const list = await pictureJobs(db, who, await own(db, who.workspaceId, idParam(c)), ask);
  await limit(db, `jobs:${who.workspaceId}`, 120, HOUR);
  await assertRoom(db, who.workspaceId, PLANS[who.plan].storageMb);
  const made = await db.transaction(async (tx) => {
    const rows: Job[] = [];
    for (const [i, job] of list.entries()) rows.push(await createJob(tx, who, { ...job, idempotencyKey: `${idempotencyKey}:${i}` }));
    return rows;
  });
  return ok(c, made.map((job) => showJob(job, null)), 201);
});

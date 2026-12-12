import { and, desc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { nearestAspect } from "@/lib/models";
import { PLANS } from "@/lib/plans";
import { asPhotograph, BLANK_WORLD, colorOf, FIRST_VIEW, type World } from "@/lib/world";
import { balance } from "../credits";
import { schema, type Db } from "../db/client";
import { planEdit } from "../edits";
import { AppError } from "../errors";
import { createJob, chooseFor, type NewJob } from "../jobs";
import { limit, track } from "../ops";
import { assertRoom } from "../storage";
import { buildWorld, WorldShape } from "../worlds";
import { body, Id, idParam, ok, type ApiEnv } from "./base";
import { listJobs, ownAsset, showJob } from "./work";

const { jobs, worlds, worldVersions } = schema;
type Row = typeof worlds.$inferSelect;
const HOUR = 3600;
const MOST = 100;
const MOST_VERSIONS = 30;
const MOST_JOBS = 60;
const contentOf = (row: Pick<Row, "content">) => row.content as unknown as World;
const stored = (world: World) => world as unknown as Record<string, unknown>;

export const places = new Hono<ApiEnv>();

async function own(db: Db, workspaceId: string, id: string): Promise<Row> {
  const [row] = await db.select().from(worlds).where(and(eq(worlds.id, id), eq(worlds.workspaceId, workspaceId)));
  if (!row) throw new AppError("NOT_FOUND", "World not found");
  return row;
}

async function assertOwnObjects(db: Db, workspaceId: string, world: World): Promise<void> {
  for (const id of new Set(world.things.flatMap((t) => (t.assetId ? [t.assetId] : [])))) {
    const asset = await ownAsset(db, workspaceId, id).catch(() => null);
    // A deleted object leaves an empty spot. Someone else's object is never accepted.
    if (!asset) {
      const [other] = await db.select({ workspaceId: schema.assets.workspaceId }).from(schema.assets).where(eq(schema.assets.id, id));
      if (other && other.workspaceId !== workspaceId) throw new AppError("NOT_FOUND", "A 3D object is missing");
    }
  }
}

places.get("/worlds", async (c) => {
  const { db, who } = c.var;
  const rows = await db.select().from(worlds).where(eq(worlds.workspaceId, who.workspaceId)).orderBy(desc(worlds.updatedAt)).limit(MOST);
  return ok(c, rows.map((r) => ({ id: r.id, title: r.title, updatedAt: r.updatedAt, about: contentOf(r).about, hour: contentOf(r).hour, ground: contentOf(r).ground, things: contentOf(r).things.map(({ shape, at, turn, size, color }) => ({ shape, at, turn, size, color })) })));
});

places.post("/worlds", async (c) => {
  const { db, who } = c.var;
  const ask = await body(c, z.object({ words: z.string().trim().max(1500).default(""), pictureId: Id.optional(), objectId: Id.optional() }));
  await limit(db, `worlds:${who.workspaceId}`, 40, HOUR);
  const have = await db.select({ n: sql<number>`count(*)::int` }).from(worlds).where(eq(worlds.workspaceId, who.workspaceId));
  if ((have[0]?.n ?? 0) >= MOST) throw new AppError("CONFLICT", `You can keep ${MOST} worlds. Delete one first.`);
  const picture = ask.pictureId ? await ownAsset(db, who.workspaceId, ask.pictureId) : null;
  if (picture && picture.kind !== "image") throw new AppError("INVALID", "Choose a picture or a floor plan");
  const object = ask.objectId ? await ownAsset(db, who.workspaceId, ask.objectId) : null;
  if (object && object.kind !== "model") throw new AppError("INVALID", "Choose a 3D object");
  const blank: World = { ...BLANK_WORLD, about: ask.words, views: [{ id: "v1", name: "First view", ...FIRST_VIEW }] };
  const content: World = ask.words || picture ? await buildWorld(ask.words, picture?.storageKey ?? null)
    : object ? { ...blank, ground: "floor", things: [{ id: "t1", name: object.title.slice(0, 60), shape: "object", assetId: object.id, at: [0, 0, 0], turn: 0, size: [2, 2, 2], color: colorOf("box") }], views: [{ id: "v1", name: "First view", from: [3, 2, 4], to: [0, 0.8, 0] }] }
    : blank;
  const [made] = await db.insert(worlds).values({ workspaceId: who.workspaceId, userId: who.userId, title: (ask.words || object?.title || "New world").slice(0, 80), content: stored(content) }).returning();
  await track(db, "world_created", who);
  return ok(c, { id: made!.id }, 201);
});

async function show(db: Db, row: Row) {
  const versions = await db.select({ id: worldVersions.id, label: worldVersions.label, createdAt: worldVersions.createdAt }).from(worldVersions).where(eq(worldVersions.worldId, row.id)).orderBy(desc(worldVersions.createdAt)).limit(MOST_VERSIONS);
  const made = await listJobs(db, and(eq(jobs.workspaceId, row.workspaceId), sql`${jobs.input}->>'worldId' = ${row.id}`), MOST_JOBS);
  return { id: row.id, title: row.title, projectId: row.projectId, content: contentOf(row), versions, jobs: made };
}

places.get("/worlds/:id", async (c) => ok(c, await show(c.var.db, await own(c.var.db, c.var.who.workspaceId, idParam(c)))));

places.put("/worlds/:id", async (c) => {
  const { db, who } = c.var;
  const row = await own(db, who.workspaceId, idParam(c));
  const { title, content } = await body(c, z.object({ title: z.string().trim().min(1).max(80).optional(), content: WorldShape.optional() }));
  if (content) await assertOwnObjects(db, who.workspaceId, content);
  await db.update(worlds).set({ ...(title ? { title } : {}), ...(content ? { content: stored(content) } : {}), updatedAt: new Date() }).where(eq(worlds.id, row.id));
  return ok(c, { saved: true });
});

places.delete("/worlds/:id", async (c) => {
  const row = await own(c.var.db, c.var.who.workspaceId, idParam(c));
  await c.var.db.delete(worlds).where(eq(worlds.id, row.id));
  return ok(c, { deleted: true });
});

/* ---------- Versions ---------- */

async function keep(db: Db, row: Row, label: string): Promise<void> {
  await db.insert(worldVersions).values({ worldId: row.id, label, content: row.content });
  const old = await db.select({ id: worldVersions.id }).from(worldVersions).where(eq(worldVersions.worldId, row.id)).orderBy(desc(worldVersions.createdAt)).offset(MOST_VERSIONS).limit(100);
  for (const { id } of old) await db.delete(worldVersions).where(eq(worldVersions.id, id));
}

places.post("/worlds/:id/versions", async (c) => {
  const { db, who } = c.var;
  const row = await own(db, who.workspaceId, idParam(c));
  const { label } = await body(c, z.object({ label: z.string().trim().min(1, "Give this version a name").max(60) }));
  await keep(db, row, label);
  return ok(c, await show(db, row), 201);
});

places.post("/worlds/:id/restore", async (c) => {
  const { db, who } = c.var;
  const row = await own(db, who.workspaceId, idParam(c));
  const { versionId } = await body(c, z.object({ versionId: Id }));
  const [version] = await db.select().from(worldVersions).where(and(eq(worldVersions.id, versionId), eq(worldVersions.worldId, row.id)));
  if (!version) throw new AppError("NOT_FOUND", "That version is gone");
  await keep(db, row, "Before going back");
  const [saved] = await db.update(worlds).set({ content: version.content, updatedAt: new Date() }).where(eq(worlds.id, row.id)).returning();
  return ok(c, await show(db, saved!));
});

/** Lays the whole place out again from new words. The old layout is kept as a version. */
places.post("/worlds/:id/build", async (c) => {
  const { db, who } = c.var;
  const row = await own(db, who.workspaceId, idParam(c));
  const { words } = await body(c, z.object({ words: z.string().trim().min(3, "Describe the place").max(1500) }));
  await limit(db, `worlds:${who.workspaceId}`, 40, HOUR);
  const content = await buildWorld(words, null);
  await keep(db, row, "Before rebuilding");
  const [saved] = await db.update(worlds).set({ content: stored(content), updatedAt: new Date() }).where(eq(worlds.id, row.id)).returning();
  return ok(c, await show(db, saved!));
});

/* ---------- Making it real ---------- */

const Real = z.object({ assetId: Id, extra: z.string().trim().max(500).default(""), quality: z.enum(["economy", "standard", "premium"]).default("standard") });

async function realJob(db: Db, workspaceId: string, row: Row, ask: z.infer<typeof Real>): Promise<Omit<NewJob, "idempotencyKey">> {
  const asset = await ownAsset(db, workspaceId, ask.assetId);
  const world = contentOf(row);
  const sent = asPhotograph(world, ask.extra);
  const common = { title: row.title, worldId: row.id, projectId: row.projectId, sent };
  if (asset.kind === "video") return { ...(await planEdit(db, workspaceId, { tool: "clip-real", assetId: asset.id, words: world.about || row.title, quality: ask.quality })), ...common };
  if (asset.kind !== "image") throw new AppError("INVALID", "Take a picture or record a move first");
  return { kind: "image", quality: ask.quality, prompt: row.title, aspect: nearestAspect(asset.width, asset.height), durationSec: 0, references: [asset.id], parentId: asset.id, ...common };
}

places.post("/worlds/:id/real/price", async (c) => {
  const { db, who } = c.var;
  const job = await realJob(db, who.workspaceId, await own(db, who.workspaceId, idParam(c)), await body(c, Real));
  const [{ model, credits }, have] = [await chooseFor(db, job), await balance(db, who.workspaceId)];
  return ok(c, { model: model.name, credits, balance: have, enough: credits <= have, durationSec: job.durationSec });
});

places.post("/worlds/:id/real", async (c) => {
  const { db, who } = c.var;
  const { idempotencyKey, ...ask } = await body(c, Real.extend({ idempotencyKey: z.string().min(8).max(80) }));
  const job = await realJob(db, who.workspaceId, await own(db, who.workspaceId, idParam(c)), ask);
  await limit(db, `jobs:${who.workspaceId}`, 120, HOUR);
  await assertRoom(db, who.workspaceId, PLANS[who.plan].storageMb);
  const made = await db.transaction((tx) => createJob(tx, who, { ...job, idempotencyKey }));
  return ok(c, showJob(made, null), 201);
});

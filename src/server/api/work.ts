import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lt, ne, sql } from "drizzle-orm";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { ASPECTS, findModel, MODELS } from "@/lib/models";
import { PLANS } from "@/lib/plans";
import { cast, direct, MAX_CAST } from "../characters";
import { findCopy, fingerprint, searchAssets } from "../brain";
import { balance } from "../credits";
import { schema, type Db } from "../db/client";
import { AppError } from "../errors";
import { cancelJob, choices, createJob, pick, successRates, type JobInput , chooseFor } from "../jobs";
import { isTestMode } from "../test-mode";
import { BadOutput, checkImage, type Checked } from "../media";
import { limit, track } from "../ops";
import { improvePrompt } from "../planner";
import { checkAudio, isAudio, toWav } from "../audio";
import { checkClip, isClip } from "../clip-file";
import { dress, findLook } from "../looks";
import { toCover } from "../model-file";
import { availableProviders } from "../providers";
import { checkQuality } from "../review";
import { assertRoom, filePath, putFile, removeAssetFiles } from "../storage";
import { body, Id, idParam, ok, Paging, query, type ApiEnv } from "./base";
import { downloadName, serveFile, serveThumb } from "./files";

const { assets, jobEvents, jobs, projects } = schema;
const HOUR = 3600;
const MAX_UPLOAD = 20 * 1024 * 1024;
const MAX_CLIP = 80 * 1024 * 1024;
const MAX_COVER = 4 * 1024 * 1024;
const CHUNK = 12;
const isListed = ne(assets.source, "helper");

type AssetRow = typeof assets.$inferSelect;
type JobRow = typeof jobs.$inferSelect;

/** What the browser may know about a file: never where it is stored. */
export const showAsset = (a: AssetRow) => ({
  id: a.id, kind: a.kind, title: a.title, source: a.source, mime: a.mime, width: a.width, height: a.height, durationMs: a.durationMs, bytes: a.bytes,
  hasPoster: a.posterKey !== null, projectId: a.projectId, jobId: a.jobId, approved: a.approvedAt !== null, createdAt: a.createdAt,
  use: a.details.use ?? null, peaks: a.details.peaks ?? null, voice: a.details.voice ?? null, madeBy: a.details.madeBy ?? null, triangles: a.details.triangles ?? null, parentId: a.parentId, review: a.review,
});

export const showJob = (j: JobRow, asset: AssetRow | null) => {
  const input = j.input as unknown as JobInput;
  return {
    id: j.id, kind: j.kind, status: j.status, model: findModel(j.modelId)?.name ?? j.modelId, modelId: j.modelId, prompt: input.prompt, aspect: input.aspect, durationSec: input.durationSec, references: input.references, characterIds: input.characterIds ?? [], sound: input.sound ?? null, part: input.part ?? null, pageId: input.pageId ?? null, tool: input.tool ?? null, parentId: input.parentId ?? null, filmId: j.filmId, designId: j.designId, runId: j.runId,
    projectId: j.projectId, planId: j.planId, creditsReserved: j.creditsReserved, creditsCharged: j.creditsCharged, error: j.status === "failed" ? j.errorMessage : null,
    started: j.startedAt !== null, createdAt: j.createdAt, finishedAt: j.finishedAt, asset: asset && !asset.deletedAt ? showAsset(asset) : null,
  };
};

export async function listJobs(db: Db, where: ReturnType<typeof and>, max: number) {
  const rows = await db.select({ job: jobs, asset: assets }).from(jobs).leftJoin(assets, eq(assets.jobId, jobs.id)).where(where).orderBy(desc(jobs.createdAt)).limit(max);
  return rows.map((row) => showJob(row.job, row.asset));
}

const Wanted = z.object({
  kind: z.enum(["image", "video", "model"]), quality: z.enum(["economy", "standard", "premium"]), modelId: z.string().max(60).optional(),
  aspect: z.enum(ASPECTS), durationSec: z.number().min(0).max(15).default(0), count: z.number().int().min(1).max(4).default(1),
});
const NewJobs = Wanted.extend({
  prompt: z.string().trim().max(4000).default(""), references: z.array(Id).max(4).default([]), characterIds: z.array(Id).max(MAX_CAST).default([]), lookId: Id.nullish(), projectId: Id.nullish(), idempotencyKey: z.string().min(8).max(80),
});

export const work = new Hono<ApiEnv>();

/* ---------- Projects ---------- */

const ProjectFields = z.object({ name: z.string().trim().min(1, "Give the project a name").max(120), brief: z.string().trim().max(4000).default(""), client: z.string().trim().max(120).default("") });

work.get("/projects", async (c) => {
  const { db, who } = c.var;
  const { archived } = query(c, z.object({ archived: z.enum(["0", "1"]).default("0") }));
  const rows = await db.select().from(projects).where(and(eq(projects.workspaceId, who.workspaceId), archived === "1" ? isNotNull(projects.archivedAt) : isNull(projects.archivedAt))).orderBy(desc(projects.updatedAt)).limit(200);
  const ids = rows.map((r) => r.id);
  const files = ids.length === 0 ? [] : await db.select({ id: assets.id, projectId: assets.projectId, kind: assets.kind, hasPoster: isNotNull(assets.posterKey) }).from(assets)
    .where(and(inArray(assets.projectId, ids), isNull(assets.deletedAt), isListed)).orderBy(desc(assets.createdAt)).limit(1000);
  return ok(c, rows.map((r) => {
    const mine = files.filter((f) => f.projectId === r.id);
    return { id: r.id, name: r.name, brief: r.brief, updatedAt: r.updatedAt, archived: r.archivedAt !== null, count: mine.length, covers: mine.filter((f) => f.kind === "image" || f.hasPoster).slice(0, 3).map((f) => ({ id: f.id, kind: f.kind })) };
  }));
});

work.post("/projects", async (c) => {
  const { db, who } = c.var;
  const fields = await body(c, ProjectFields);
  await limit(db, `projects:${who.workspaceId}`, 60, HOUR);
  const [made] = await db.insert(projects).values({ ...fields, workspaceId: who.workspaceId, createdBy: who.userId }).returning();
  await track(db, "project_created", who);
  return ok(c, { id: made!.id }, 201);
});

async function ownProject(db: Db, workspaceId: string, id: string) {
  const [project] = await db.select().from(projects).where(and(eq(projects.id, id), eq(projects.workspaceId, workspaceId)));
  if (!project) throw new AppError("NOT_FOUND", "Project not found");
  return project;
}

work.get("/projects/:id", async (c) => {
  const p = await ownProject(c.var.db, c.var.who.workspaceId, idParam(c));
  return ok(c, { id: p.id, name: p.name, brief: p.brief, client: p.client, archived: p.archivedAt !== null, createdAt: p.createdAt, updatedAt: p.updatedAt });
});

work.patch("/projects/:id", async (c) => {
  const { db, who } = c.var;
  const project = await ownProject(db, who.workspaceId, idParam(c));
  const { archived, ...fields } = await body(c, z.object({ name: z.string().trim().min(1).max(120).optional(), brief: z.string().trim().max(4000).optional(), client: z.string().trim().max(120).optional(), archived: z.boolean().optional() }));
  await db.update(projects).set({ ...fields, ...(archived === undefined ? {} : { archivedAt: archived ? new Date() : null }), updatedAt: new Date() }).where(eq(projects.id, project.id));
  return ok(c, { id: project.id });
});

/* ---------- Models and prices ---------- */

work.get("/models", async (c) => {
  const [available, rates] = [availableProviders(), await successRates(c.var.db)];
  const hasReal = available.has("fal") || available.has("google");
  return ok(c, MODELS.filter((m) => m.provider !== "sandbox" || (available.has("sandbox") && !hasReal)).map((m) => ({ id: m.id, available: available.has(m.provider), successRate: rates[m.id] ?? null })));
});

work.post("/estimate", async (c) => {
  const { db, who } = c.var;
  const want = await body(c, Wanted.extend({ references: z.number().int().min(0).max(4).default(0) }));
  const have = await balance(db, who.workspaceId);
  const refs = Array<string>(want.references).fill("x");
  const options = isTestMode() ? [await chooseFor(db, { ...want, references: refs })] : want.modelId ? [await pick(db, { ...want, references: refs })] : await choices(db, want);
  const best = options[0];
  if (!best) return ok(c, { model: null, credits: 0, total: 0, durationSec: 0, reason: "No model that can make this is connected yet.", balance: have, enough: false, others: [] });
  return ok(c, {
    modelId: best.model.id, model: best.model.name, credits: best.credits, total: best.credits * want.count, durationSec: best.durationSec, reason: "reason" in best ? best.reason : best.model.blurb, balance: have, enough: best.credits * want.count <= have,
    others: options.slice(1, 4).map((o) => ({ modelId: o.model.id, model: o.model.name, credits: o.credits })),
  });
});

work.post("/prompt/improve", async (c) => {
  const { db, who } = c.var;
  const { prompt, kind } = await body(c, z.object({ prompt: z.string().trim().min(3, "Write a few words first").max(4000), kind: z.enum(["image", "video"]) }));
  await limit(db, `improve:${who.workspaceId}`, 40, HOUR);
  await track(db, "prompt_improved", who, { kind });
  return ok(c, { prompt: await improvePrompt(prompt, kind) });
});

/* ---------- Jobs ---------- */

work.get("/jobs", async (c) => {
  const { db, who } = c.var;
  const q = query(c, z.object({ ...Paging, status: z.enum(["active", "ended", "all"]).default("all"), kind: z.enum(["audio", "visual", "model"]).optional(), projectId: Id.optional() }));
  const active = inArray(jobs.status, ["queued", "processing"]);
  return ok(c, await listJobs(db, and(
    eq(jobs.workspaceId, who.workspaceId), q.projectId ? eq(jobs.projectId, q.projectId) : undefined, q.before ? lt(jobs.createdAt, new Date(q.before)) : undefined,
    q.kind === "audio" || q.kind === "model" ? eq(jobs.kind, q.kind) : q.kind === "visual" ? inArray(jobs.kind, ["image", "video"]) : undefined,
    q.status === "active" ? active : q.status === "ended" ? sql`not ${active}` : undefined,
  ), q.limit));
});

/** How many pictures the model will look at. */
const roomFor = (kind: "image" | "video", modelId?: string): number => Math.max(0, ...MODELS.filter((m) => m.kind === kind && !m.tool && (!modelId || m.id === modelId) && availableProviders().has(m.provider)).map((m) => m.maxReferences));

work.post("/jobs", async (c) => {
  const { db, who } = c.var;
  const { count: copies, idempotencyKey, characterIds, lookId, ...asked } = await body(c, NewJobs);
  const isObject = asked.kind === "model";
  const people = isObject ? [] : await cast(db, who.workspaceId, characterIds);
  const directed = asked.kind === "model" ? { references: asked.references } : direct(asked.prompt, people, asked.references, asked.kind);
  const look = lookId && !isObject ? await findLook(db, who.workspaceId, lookId) : null;
  const dressed = look && asked.kind !== "model" ? dress({ prompt: asked.prompt, kind: asked.kind, ...directed }, look, roomFor(asked.kind, asked.modelId)) : {};
  const want = { ...asked, ...directed, ...dressed, ...(people.length > 0 ? { characterIds } : {}) };
  const isTool = want.modelId !== undefined && findModel(want.modelId)?.promptless === true;
  if (!isTool && !(isObject && want.references.length > 0) && want.prompt.length < 3) throw new AppError("INVALID", "Describe what you want to make");
  await limit(db, `jobs:${who.workspaceId}`, 120, HOUR);
  await assertRoom(db, who.workspaceId, PLANS[who.plan].storageMb);
  const made = await db.transaction(async (tx) => {
    const list: JobRow[] = [];
    for (let i = 0; i < copies; i++) list.push(await createJob(tx, who, { ...want, idempotencyKey: `${idempotencyKey}:${i}` }));
    if (want.projectId) await tx.update(projects).set({ updatedAt: new Date() }).where(and(eq(projects.id, want.projectId), eq(projects.workspaceId, who.workspaceId)));
    return list;
  });
  return ok(c, made.map((job) => showJob(job, null)), 201);
});

work.get("/jobs/:id", async (c) => {
  const { db, who } = c.var;
  const [job] = await listJobs(db, and(eq(jobs.id, idParam(c)), eq(jobs.workspaceId, who.workspaceId)), 1);
  if (!job) throw new AppError("NOT_FOUND", "Job not found");
  const events = await db.select({ step: jobEvents.step, detail: jobEvents.detail, at: jobEvents.createdAt }).from(jobEvents).where(eq(jobEvents.jobId, job.id)).orderBy(asc(jobEvents.createdAt));
  return ok(c, { ...job, events });
});

work.post("/jobs/:id/cancel", async (c) => {
  await cancelJob(c.var.db, c.var.who.workspaceId, idParam(c));
  return ok(c, { cancelled: true });
});

/* ---------- Files ---------- */

export async function ownAsset(db: Db, workspaceId: string, id: string): Promise<AssetRow> {
  const [asset] = await db.select().from(assets).where(and(eq(assets.id, id), eq(assets.workspaceId, workspaceId), isNull(assets.deletedAt)));
  if (!asset) throw new AppError("NOT_FOUND", "File not found");
  return asset;
}

work.get("/assets", async (c) => {
  const { db, who } = c.var;
  const q = query(c, z.object({ ...Paging, kind: z.enum(["image", "video", "audio", "model"]).optional(), projectId: Id.optional(), source: z.enum(["generated", "upload"]).optional(), approved: z.literal("1").optional(), q: z.string().trim().max(200).optional() }));
  if (q.q) {
    await limit(db, `search:${who.workspaceId}`, 300, HOUR);
    return ok(c, (await searchAssets(db, who.workspaceId, q.q, q.limit)).map(showAsset));
  }
  const rows = await db.select().from(assets).where(and(
    eq(assets.workspaceId, who.workspaceId), isNull(assets.deletedAt), isListed, q.kind ? eq(assets.kind, q.kind) : undefined, q.projectId ? eq(assets.projectId, q.projectId) : undefined,
    q.source ? eq(assets.source, q.source) : undefined, q.approved ? isNotNull(assets.approvedAt) : undefined, q.before ? lt(assets.createdAt, new Date(q.before)) : undefined,
  )).orderBy(desc(assets.createdAt)).limit(q.limit);
  return ok(c, rows.map(showAsset));
});

const uploadLimit = bodyLimit({ maxSize: MAX_CLIP + 64 * 1024, onError: () => { throw new AppError("INVALID", "That file is over 80 MB"); } });

work.post("/assets", uploadLimit, async (c) => {
  const { db, who } = c.var;
  await limit(db, `uploads:${who.workspaceId}`, 60, HOUR);
  await assertRoom(db, who.workspaceId, PLANS[who.plan].storageMb);
  const form = await c.req.parseBody();
  const { file, projectId, helper } = form;
  if (!(file instanceof File) || file.size === 0) throw new AppError("INVALID", "Choose a file to upload");
  const clip = isClip(Buffer.from(await file.slice(0, CHUNK).arrayBuffer()));
  if (file.size > (clip ? MAX_CLIP : MAX_UPLOAD)) throw new AppError("INVALID", clip ? "That video is over 80 MB" : "That file is over 20 MB");
  if (clip) await limit(db, `clips:${who.workspaceId}`, 20, HOUR);
  const project = typeof projectId === "string" && projectId ? await ownProject(db, who.workspaceId, Id.parse(projectId)) : null;
  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = clip ? "video" : isAudio(bytes) ? "audio" : "image";
  let checked: Checked & { peaks?: number[] };
  try { checked = kind === "video" ? await checkClip(bytes) : kind === "audio" ? await checkAudio(bytes, { madeHere: false }) : await checkImage(bytes); } catch (error) {
    if (error instanceof BadOutput) throw new AppError("INVALID", kind !== "image" ? error.message : "Upload a JPG, PNG or WebP image at least 200 pixels on its shortest side, an MP3 or WAV sound, or an MP4, MOV or WebM video");
    throw error;
  }
  const isHelper = helper === "1" && kind === "image";
  const code = kind === "image" && !isHelper ? await fingerprint(checked.bytes) : null;
  const copy = await findCopy(db, who.workspaceId, code);
  const id = randomUUID();
  const storageKey = `${who.workspaceId}/${id}.${checked.ext}`;
  const posterKey = checked.poster ? `${who.workspaceId}/${id}-cover.jpg` : null;
  await putFile(storageKey, checked.bytes);
  if (posterKey && checked.poster) await putFile(posterKey, checked.poster);
  const [asset] = await db.insert(assets).values({
    id, workspaceId: who.workspaceId, projectId: project?.id ?? null, source: isHelper ? "helper" : "upload", describedAt: isHelper ? new Date() : null, posterKey, kind, title: file.name.replace(/\.\w+$/, "").slice(0, 120),
    mime: checked.mime, bytes: checked.bytes.length + (checked.poster?.length ?? 0), width: checked.width, height: checked.height, durationMs: checked.durationMs, storageKey, fingerprint: code, details: checked.peaks ? { peaks: checked.peaks } : {},
  }).returning();
  await track(db, "file_uploaded", who);
  return ok(c, { ...showAsset(asset!), copyOf: copy }, 201);
});

work.patch("/assets/:id", async (c) => {
  const { db, who } = c.var;
  const asset = await ownAsset(db, who.workspaceId, idParam(c));
  const change = await body(c, z.object({ title: z.string().trim().min(1).max(120).optional(), approved: z.boolean().optional(), projectId: Id.nullable().optional() }));
  if (change.projectId) await ownProject(db, who.workspaceId, change.projectId);
  const [saved] = await db.update(assets).set({
    ...(change.title ? { title: change.title } : {}), ...(change.projectId === undefined ? {} : { projectId: change.projectId }),
    ...(change.approved === undefined ? {} : { approvedAt: change.approved ? (asset.approvedAt ?? new Date()) : null }),
  }).where(eq(assets.id, asset.id)).returning();
  if (change.approved && !asset.approvedAt) await track(db, "file_approved", who, { kind: asset.kind });
  return ok(c, showAsset(saved!));
});

work.post("/assets/:id/check", async (c) => {
  const { db, who } = c.var;
  const asset = await ownAsset(db, who.workspaceId, idParam(c));
  const { brandId } = await body(c, z.object({ brandId: Id.nullish() }));
  await limit(db, `checks:${who.workspaceId}`, 60, HOUR);
  const [brand] = brandId ? await db.select().from(schema.brands).where(and(eq(schema.brands.id, brandId), eq(schema.brands.workspaceId, who.workspaceId))) : [];
  if (brandId && !brand) throw new AppError("NOT_FOUND", "Brand not found");
  const review = await checkQuality(db, asset, brand ?? null);
  await track(db, "quality_checked", who, { kind: asset.kind });
  return ok(c, review);
});

/** A 3D object is drawn in the browser, which sends back a picture of it for the library. */
work.post("/assets/:id/cover", async (c) => {
  const { db, who } = c.var;
  const asset = await ownAsset(db, who.workspaceId, idParam(c));
  if (asset.kind !== "model") throw new AppError("INVALID", "Only a 3D object needs a cover");
  await limit(db, `covers:${who.workspaceId}`, 120, HOUR);
  const { file } = await c.req.parseBody();
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_COVER) throw new AppError("INVALID", "Send one picture");
  const cover = await toCover(Buffer.from(await file.arrayBuffer())).catch(() => { throw new AppError("INVALID", "That picture could not be read"); });
  const posterKey = `${who.workspaceId}/${randomUUID()}-cover.jpg`;
  await putFile(posterKey, cover);
  // The old cover may be cached under the old name, so each one gets a new name.
  await db.update(assets).set({ posterKey, describedAt: null }).where(eq(assets.id, asset.id));
  if (asset.posterKey) await removeAssetFiles({ storageKey: asset.posterKey, posterKey: null });
  return ok(c, { saved: true });
});

work.delete("/assets/:id", async (c) => {
  const asset = await ownAsset(c.var.db, c.var.who.workspaceId, idParam(c));
  await c.var.db.update(assets).set({ deletedAt: new Date() }).where(eq(assets.id, asset.id));
  await removeAssetFiles(asset);
  return ok(c, { deleted: true });
});

work.get("/assets/:id/file", async (c) => {
  const asset = await ownAsset(c.var.db, c.var.who.workspaceId, idParam(c));
  const { w, download, as } = query(c, z.object({ w: z.coerce.number().int().optional(), download: z.literal("1").optional(), as: z.literal("wav").optional() }));
  if (as && asset.kind === "audio") return new Response(new Uint8Array(await toWav(filePath(asset.storageKey))), { headers: { "Content-Type": "audio/wav", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(downloadName(asset.title, "audio/wav"))}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  if (w) {
    const still = asset.kind === "image" ? asset.storageKey : asset.posterKey;
    if (!still) throw new AppError("NOT_FOUND", "No preview for this file");
    return serveThumb(still, w);
  }
  return serveFile({ key: asset.storageKey, mime: asset.mime, range: c.req.header("range"), attachment: download ? downloadName(asset.title, asset.mime) : undefined });
});

/* ---------- Numbers for the person ---------- */

work.get("/usage", async (c) => {
  const { db, who } = c.var;
  const since = sql`${jobs.createdAt} > now() - interval '30 days'`;
  const day = sql<string>`to_char(${jobs.createdAt} at time zone 'utc', 'YYYY-MM-DD')`;
  const mine = and(eq(jobs.workspaceId, who.workspaceId), since);
  const daily = await db.select({ day, credits: sql<number>`sum(${jobs.creditsCharged})::int`, made: sql<number>`count(*) filter (where ${jobs.status} = 'completed')::int`, failed: sql<number>`count(*) filter (where ${jobs.status} = 'failed')::int` }).from(jobs).where(mine).groupBy(day).orderBy(day);
  const models = await db.select({ modelId: jobs.modelId, credits: sql<number>`sum(${jobs.creditsCharged})::int`, made: sql<number>`count(*) filter (where ${jobs.status} = 'completed')::int`, failed: sql<number>`count(*) filter (where ${jobs.status} = 'failed')::int` }).from(jobs).where(mine).groupBy(jobs.modelId).orderBy(desc(sql`sum(${jobs.creditsCharged})`));
  const [approved] = await db.select({ n: count() }).from(assets).where(and(eq(assets.workspaceId, who.workspaceId), isNotNull(assets.approvedAt), isNull(assets.deletedAt), eq(assets.source, "generated"), sql`${assets.createdAt} > now() - interval '30 days'`));
  return ok(c, { daily, models: models.map((m) => ({ ...m, name: findModel(m.modelId)?.name ?? m.modelId })), approved: approved?.n ?? 0 });
});

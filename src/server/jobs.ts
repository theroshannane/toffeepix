import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { creditsToCharge, creditsToReserve, findModel, nearestDuration, type Aspect, type Kind, type Model, type Quality } from "@/lib/models";
import { PLANS, type PlanId } from "@/lib/plans";
import { checkAudio, type CheckedAudio } from "./audio";
import { reserve, settle } from "./credits";
import { cutAssetIds, type Cut } from "./cut";
import { schema, type Db, type Executor, type Tx } from "./db/client";
import { AppError } from "./errors";
import { BadOutput, checkImage, checkVideo, type Checked } from "./media";
import { checkModel } from "./model-file";
import { track } from "./ops";
import { availableProviders, providers } from "./providers";
import { isTestMode } from "./test-mode";
import { emit } from "./hooks";
import { ProviderError, type FileRole, type Output, type ProviderJob, type Sides, type Sound, type StepResult } from "./providers/types";
import { rankModels, type Choice, type RouteRequest } from "./router";
import { safeGet } from "./safe-fetch";
import { filePath, putFile, removeFile } from "./storage";

const { assets, jobEvents, jobs, projects } = schema;
export type Job = typeof jobs.$inferSelect;

export interface JobInput {
  prompt: string; aspect: Aspect; durationSec: number; references: string[];
  /** What the model is told, when that is more than the person wrote. */
  sent?: string;
  title?: string;
  sound?: Sound;
  cut?: Cut;
  characterIds?: string[];
  /** The part of a film this is for. */
  part?: string;
  /** The edit being made, and the file it starts from. */
  tool?: string;
  parentId?: string;
  /** The clip, voice or mask a tool works on. */
  files?: Partial<Record<FileRole, string>>;
  expand?: Sides;
  mp?: number;
  productId?: string;
  worldId?: string;
  /** The page of a design this picture is for. */
  pageId?: string;
}
export interface NewJob extends JobInput { kind: Kind; quality: Quality; modelId?: string; projectId?: string | null; planId?: string | null; filmId?: string | null; designId?: string | null; runId?: string | null; idempotencyKey: string }
export interface Actor { workspaceId: string; userId: string; plan: PlanId }

const ACTIVE = ["queued", "processing"] as const;
const LEASE_MS = 10 * 60_000;
const GIVE_UP_MS = 25 * 60_000;
const MAX_TRIES = 4;
const MAX_OUTPUT_BYTES = 150 * 1024 * 1024;
const MAX_COVER_BYTES = 12 * 1024 * 1024;
const RELIABILITY_SAMPLE = 400;
const MIN_SAMPLE = 5;

/** The share of recent finished jobs that worked, by model. */
export async function successRates(db: Executor): Promise<Record<string, number>> {
  const recent = await db.select({ modelId: jobs.modelId, status: jobs.status }).from(jobs).where(inArray(jobs.status, ["completed", "failed"])).orderBy(desc(jobs.createdAt)).limit(RELIABILITY_SAMPLE);
  const counts = new Map<string, { good: number; all: number }>();
  for (const job of recent) {
    const seen = counts.get(job.modelId) ?? { good: 0, all: 0 };
    counts.set(job.modelId, { good: seen.good + (job.status === "completed" ? 1 : 0), all: seen.all + 1 });
  }
  return Object.fromEntries([...counts].filter(([, c]) => c.all >= MIN_SAMPLE).map(([id, c]) => [id, c.good / c.all]));
}

export async function choices(db: Executor, req: RouteRequest): Promise<Choice[]> {
  return rankModels(req, { available: availableProviders(), successRate: await successRates(db) });
}

/** The model to use: the one named, checked against what was asked, or the router's pick. */
export async function pick(tx: Executor, job: Pick<NewJob, "kind" | "quality" | "modelId" | "aspect" | "durationSec" | "references" | "sound" | "mp"> & { prompt?: string }): Promise<{ model: Model; durationSec: number; credits: number }> {
  const named = job.modelId ? findModel(job.modelId) : undefined;
  if (job.modelId && !named) throw new AppError("INVALID", "That model does not exist");
  if (!named) {
    const [best] = await choices(tx, { kind: job.kind, quality: job.quality, aspect: job.aspect, durationSec: job.durationSec, references: job.references.length, ...(job.sound ? { use: job.sound.use, chars: job.prompt?.length } : {}) });
    if (!best) throw new AppError("NO_MODEL", "No model that can make this is connected yet.");
    return { model: best.model, durationSec: best.durationSec, credits: best.credits };
  }
  if (!availableProviders().has(named.provider)) throw new AppError("NO_MODEL", `${named.name} is not connected yet.`);
  if (named.kind !== job.kind) throw new AppError("INVALID", `${named.name} does not make that.`);
  if (!named.aspects.includes(job.aspect)) throw new AppError("INVALID", `${named.name} does not do ${job.aspect}.`);
  if (job.references.length > named.maxReferences) throw new AppError("INVALID", named.maxReferences === 0 ? `${named.name} cannot use reference images.` : `${named.name} takes up to ${named.maxReferences} reference image${named.maxReferences > 1 ? "s" : ""}.`);
  if (named.promptless && named.maxReferences > 0 && job.references.length === 0) throw new AppError("INVALID", `${named.name} needs an image.`);
  const durationSec = named.followsSource ? job.durationSec : nearestDuration(named, job.durationSec);
  return { model: named, durationSec, credits: creditsToReserve(named, { aspect: job.aspect, durationSec, chars: job.prompt?.length, mp: job.mp }) };
}

const SAMPLE: Record<Kind, string> = { image: "sample-image", video: "sample-video", audio: "sample-voice", model: "sample-object" };

/** In test mode: the labelled sample that stands in for any model, free. */
function sampleFor(job: Pick<NewJob, "kind" | "durationSec" | "sound">): { model: Model; durationSec: number; credits: number } {
  const model = findModel(job.kind === "audio" && job.sound ? `sample-${job.sound.use}` : SAMPLE[job.kind]) ?? findModel(SAMPLE[job.kind])!;
  return { model, durationSec: nearestDuration(model, job.durationSec), credits: 0 };
}

/** What a job will use and cost. A test key always gets a free sample; joining clips is free anyway. */
export async function chooseFor(tx: Executor, job: Parameters<typeof pick>[1]): Promise<{ model: Model; durationSec: number; credits: number }> {
  return isTestMode() && !("cut" in job && job.cut) ? sampleFor(job) : pick(tx, job);
}

/** Only what the job needs, so nothing else a caller passes is stored. */
function jobInput({ prompt, aspect, references, sent, title, sound, cut, characterIds, part, tool, parentId, files, expand, mp, productId, worldId, pageId }: NewJob, durationSec: number): Record<string, unknown> {
  const all: JobInput = { prompt, aspect, durationSec, references, sent, title, sound, cut, characterIds, part, tool, parentId, files, expand, mp, productId, worldId, pageId };
  return Object.fromEntries(Object.entries(all).filter(([, value]) => value !== undefined));
}

/** Creates a job and sets its credits aside, together or not at all. The same key returns the same job. */
export async function createJob(tx: Tx, actor: Actor, input: NewJob): Promise<Job> {
  const mine = and(eq(jobs.workspaceId, actor.workspaceId), eq(jobs.idempotencyKey, input.idempotencyKey));
  const [existing] = await tx.select().from(jobs).where(mine);
  if (existing) return existing;

  if (input.projectId) {
    const [project] = await tx.select({ id: projects.id }).from(projects).where(and(eq(projects.id, input.projectId), eq(projects.workspaceId, actor.workspaceId)));
    if (!project) throw new AppError("NOT_FOUND", "Project not found");
  }
  if (input.references.length > 0) {
    const found = await tx.select({ id: assets.id }).from(assets).where(and(inArray(assets.id, input.references), eq(assets.workspaceId, actor.workspaceId), eq(assets.kind, "image"), isNull(assets.deletedAt)));
    if (found.length !== new Set(input.references).size) throw new AppError("NOT_FOUND", "A reference image is missing");
  }

  const extra = Object.values(input.files ?? {});
  if (input.cut || extra.length > 0) {
    const ids = [...new Set([...(input.cut ? cutAssetIds(input.cut) : []), ...extra])];
    const found = await tx.select({ id: assets.id }).from(assets).where(and(inArray(assets.id, ids), eq(assets.workspaceId, actor.workspaceId), isNull(assets.deletedAt)));
    if (found.length !== ids.length) throw new AppError("NOT_FOUND", "A clip or sound is missing");
  }

  const { model, durationSec: offered, credits } = await chooseFor(tx, input);
  if (model.provider === "studio" && !input.cut) throw new AppError("INVALID", `${model.name} needs clips.`);
  const durationSec = input.cut ? input.durationSec : offered;
  const [job] = await tx.insert(jobs).values({
    workspaceId: actor.workspaceId, userId: actor.userId, projectId: input.projectId ?? null, planId: input.planId ?? null, filmId: input.filmId ?? null, designId: input.designId ?? null, runId: input.runId ?? null, kind: input.kind,
    modelId: model.id, provider: model.provider, idempotencyKey: input.idempotencyKey, creditsReserved: credits,
    costMicros: model.provider === "sandbox" ? 0 : Math.round(model.costUsd({ aspect: input.aspect, durationSec, chars: input.prompt.length, mp: input.mp }) * 1e6),
    input: jobInput(input, durationSec),
  }).returning();
  await reserve(tx, actor.workspaceId, job!.id, credits);

  // Counted after the workspace lock that reserve takes, so two requests at once cannot both slip under the limit.
  const [active] = await tx.select({ n: sql<string>`count(*)` }).from(jobs).where(and(eq(jobs.workspaceId, actor.workspaceId), inArray(jobs.status, [...ACTIVE])));
  const max = PLANS[actor.plan].maxActiveJobs;
  if (Number(active?.n ?? 0) > max) throw new AppError("TOO_MANY_JOBS", `Your plan runs ${max} at a time. Wait for one to finish.`);

  await tx.insert(jobEvents).values([{ jobId: job!.id, step: "credits reserved", detail: `${credits}` }, { jobId: job!.id, step: "queued", detail: model.name }]);
  await track(tx, "job_created", actor, { model: model.id, kind: input.kind, credits });
  return job!;
}

/* ---------- Running ---------- */

/** Takes jobs that are due. Other workers skip rows this one holds. */
export async function claim(db: Db, max: number): Promise<Job[]> {
  const due = db.select({ id: jobs.id }).from(jobs)
    .where(and(inArray(jobs.status, [...ACTIVE]), sql`${jobs.nextRunAt} <= now()`, or(isNull(jobs.lockedUntil), lt(jobs.lockedUntil, sql`now()`))))
    .orderBy(asc(jobs.nextRunAt)).limit(max).for("update", { skipLocked: true });
  return db.update(jobs).set({ lockedUntil: new Date(Date.now() + LEASE_MS) }).where(inArray(jobs.id, due)).returning();
}

async function toProviderJob(db: Db, job: Job, model: Model): Promise<ProviderJob> {
  const input = job.input as unknown as JobInput;
  const rows = input.references.length > 0 ? await db.select().from(assets).where(and(inArray(assets.id, input.references), isNull(assets.deletedAt))) : [];
  const ordered = input.references.map((id) => rows.find((row) => row.id === id)).filter((row) => row !== undefined);
  if (ordered.length !== input.references.length) throw new ProviderError("MISSING_REFERENCE", "A reference image was deleted before this could run.", false);
  const { cut } = input;
  const pieces = cut ? await db.select().from(assets).where(and(inArray(assets.id, cutAssetIds(cut)), isNull(assets.deletedAt))) : [];
  if (cut && pieces.length !== cutAssetIds(cut).length) throw new ProviderError("MISSING_REFERENCE", "A clip or sound was deleted before the film was made.", false);
  const cutFiles = Object.fromEntries(pieces.map((p) => [p.id, { path: filePath(p.storageKey), mime: p.mime }]));
  const roles = Object.entries(input.files ?? {}) as [FileRole, string][];
  const parts = roles.length > 0 ? await db.select().from(assets).where(and(inArray(assets.id, roles.map(([, id]) => id)), isNull(assets.deletedAt))) : [];
  const files = Object.fromEntries(roles.map(([role, id]) => {
    const row = parts.find((p) => p.id === id);
    if (!row) throw new ProviderError("MISSING_REFERENCE", "The file to change was deleted before this could run.", false);
    return [role, { assetId: row.id, mime: row.mime, path: filePath(row.storageKey) }];
  }));
  return { sound: input.sound, files, expand: input.expand, cut, cutFiles, id: job.id, model, prompt: input.sent ?? input.prompt, aspect: input.aspect, durationSec: input.durationSec, references: ordered.map((row) => ({ assetId: row.id, mime: row.mime, path: filePath(row.storageKey) })), requestId: job.providerRequestId, meta: job.providerMeta };
}

/** Moves one claimed job forward by a step. */
export async function advance(db: Db, job: Job): Promise<void> {
  const model = findModel(job.modelId);
  if (!model) return fail(db, job, "UNKNOWN_MODEL", "This model is no longer offered.");
  try {
    if (job.startedAt && Date.now() - job.startedAt.getTime() > GIVE_UP_MS) return await fail(db, job, "TIMEOUT", "This took too long, so it was stopped.");
    // Google answers in one long call. If the worker died during it, the job is simply tried again.
    if (!job.providerRequestId && job.attempts >= MAX_TRIES) return await fail(db, job, "TIMEOUT", "This could not be finished after several tries.");
    const provider = providers[model.provider];
    const request = await toProviderJob(db, job, model);
    let result: StepResult;
    if (job.providerRequestId) result = await provider.poll(request);
    else {
      await db.update(jobs).set({ status: "processing", startedAt: job.startedAt ?? new Date(), attempts: job.attempts + 1 }).where(and(eq(jobs.id, job.id), inArray(jobs.status, [...ACTIVE])));
      result = await provider.submit(request);
    }
    if (result.state === "failed") return await fail(db, job, result.code, result.message);
    if (result.state === "pending") return await wait(db, job, result);
    await finish(db, job, model, result.outputs);
  } catch (error) {
    await handleError(db, job, error);
  }
}

async function wait(db: Db, job: Job, result: Extract<StepResult, { state: "pending" }>): Promise<void> {
  const isNew = !job.providerRequestId;
  await db.update(jobs).set({
    ...(isNew ? { providerRequestId: result.requestId, providerMeta: result.meta ?? {} } : {}),
    nextRunAt: new Date(Date.now() + (result.checkInMs ?? 5_000)), lockedUntil: null,
  }).where(and(eq(jobs.id, job.id), inArray(jobs.status, [...ACTIVE])));
  if (isNew) await db.insert(jobEvents).values({ jobId: job.id, step: "sent to provider" });
}

async function handleError(db: Db, job: Job, error: unknown): Promise<void> {
  if (error instanceof BadOutput) return fail(db, job, "BAD_OUTPUT", error.message);
  const known = error instanceof ProviderError || error instanceof AppError;
  if (!known) console.error("job failed unexpectedly", job.id, error);
  const retryable = error instanceof ProviderError ? error.retryable : error instanceof AppError && error.code === "UPSTREAM";
  const tries = Number(job.providerMeta.errors ?? 0) + 1;
  if (!retryable || tries >= MAX_TRIES) return fail(db, job, error instanceof ProviderError ? error.code : "INTERNAL", known ? (error as Error).message : "Something went wrong on our side.");
  await db.update(jobs).set({ providerMeta: { ...job.providerMeta, errors: tries }, nextRunAt: new Date(Date.now() + 2 ** tries * 5_000), lockedUntil: null }).where(and(eq(jobs.id, job.id), inArray(jobs.status, [...ACTIVE])));
  await db.insert(jobEvents).values({ jobId: job.id, step: "trying again", detail: (error as Error).message });
}

const readOutput = async (output: Output): Promise<Buffer> => "bytes" in output ? output.bytes : (await safeGet(output.url, { maxBytes: MAX_OUTPUT_BYTES, timeoutMs: 120_000 })).bytes;

const CLIP_ENDS_EARLY: Record<string, number> = { "lip-sync": 1, "motion-lite": 1, "motion-best": 1 };

/** Looks at what came back before anyone pays for it. */
async function check(bytes: Buffer, model: Model, input: JobInput, output: Output): Promise<Checked & Partial<CheckedAudio> & { triangles?: number }> {
  if (model.kind === "image") return checkImage(bytes, { aspect: input.aspect, anyShape: model.tool });
  if (model.kind === "audio") return checkAudio(bytes, { madeHere: true });
  if (model.kind === "model") return checkModel(bytes, output.coverUrl ? await safeGet(output.coverUrl, { maxBytes: MAX_COVER_BYTES, timeoutMs: 30_000 }).then((r) => r.bytes).catch(() => null) : null);
  return checkVideo(bytes, { aspect: input.aspect, durationSec: CLIP_ENDS_EARLY[model.id] ?? input.durationSec, fromImage: input.references.length > 0 || model.tool === true && input.files !== undefined });
}

async function finish(db: Db, job: Job, model: Model, outputs: Output[]): Promise<void> {
  const input = job.input as unknown as JobInput;
  const bytes = await readOutput(outputs[0]!);
  const checked = await check(bytes, model, input, outputs[0]!);
  const id = randomUUID();
  const storageKey = `${job.workspaceId}/${id}.${checked.ext}`;
  const posterKey = checked.poster ? `${job.workspaceId}/${id}-cover.jpg` : null;
  await putFile(storageKey, checked.bytes);
  if (posterKey && checked.poster) await putFile(posterKey, checked.poster);

  const kept = await db.transaction(async (tx) => {
    const [done] = await tx.update(jobs).set({ status: "completed", finishedAt: new Date(), lockedUntil: null }).where(and(eq(jobs.id, job.id), inArray(jobs.status, [...ACTIVE]))).returning();
    if (!done) return false;
    const charge = creditsToCharge(model, { ...input, chars: input.prompt.length }, checked.durationMs ? checked.durationMs / 1000 : null, job.creditsReserved);
    const charged = await settle(tx, job.workspaceId, job.id, charge, model.name);
    await tx.update(jobs).set({ creditsCharged: charged }).where(eq(jobs.id, job.id));
    const parentId = input.parentId ? (await tx.select({ id: assets.id }).from(assets).where(eq(assets.id, input.parentId)))[0]?.id : undefined;
    await tx.insert(assets).values({
      id, workspaceId: job.workspaceId, projectId: done.projectId, jobId: job.id, parentId: parentId ?? null, source: "generated", kind: model.kind, title: (input.title ?? input.prompt).slice(0, 120) || model.name,
      details: { madeBy: model.name, ...(checked.triangles ? { triangles: checked.triangles } : {}), ...(input.sound ? { use: input.sound.use, peaks: checked.peaks } : {}), ...(input.sound?.use === "voice" ? { voice: input.sound.voices.join(" and ") } : {}), ...(job.filmId ? { filmId: job.filmId } : {}) },
      mime: checked.mime, bytes: checked.bytes.length + (checked.poster?.length ?? 0), width: checked.width, height: checked.height, durationMs: checked.durationMs, storageKey, posterKey,
    });
    await tx.insert(jobEvents).values([{ jobId: job.id, step: "quality checked" }, { jobId: job.id, step: "completed", detail: `${charged} credits` }]);
    await track(tx, "job_completed", { workspaceId: job.workspaceId, userId: job.userId ?? undefined }, { model: model.id, credits: charged });
    await emit(tx, job.workspaceId, "job.done", { jobId: job.id, fileId: id, kind: model.kind, title: (input.title ?? input.prompt).slice(0, 120), projectId: done.projectId, runId: job.runId, credits: charged });
    return true;
  });
  // Cancelled while it was finishing: nobody owns these files.
  if (!kept) await Promise.all([removeFile(storageKey), posterKey ? removeFile(posterKey) : null]);
}

/** Ends a job that did not work and returns every credit. */
export async function fail(db: Db, job: Pick<Job, "id" | "workspaceId" | "userId" | "modelId">, code: string, message: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [ended] = await tx.update(jobs).set({ status: "failed", errorCode: code, errorMessage: message, finishedAt: new Date(), lockedUntil: null }).where(and(eq(jobs.id, job.id), inArray(jobs.status, [...ACTIVE]))).returning();
    if (!ended) return;
    await settle(tx, job.workspaceId, job.id, 0, "Job failed");
    await tx.insert(jobEvents).values({ jobId: job.id, step: "failed, credits returned", detail: message });
    await track(tx, "job_failed", { workspaceId: job.workspaceId, userId: job.userId ?? undefined }, { model: job.modelId, code });
    await emit(tx, job.workspaceId, "job.failed", { jobId: job.id, runId: ended.runId, code, message });
  });
}

/** Stops a job that has not started running, and returns its credits. */
export async function cancelJob(db: Db, workspaceId: string, jobId: string): Promise<void> {
  const [job] = await db.select().from(jobs).where(and(eq(jobs.id, jobId), eq(jobs.workspaceId, workspaceId)));
  if (!job) throw new AppError("NOT_FOUND", "Job not found");
  if (job.status === "cancelled") return;
  if (job.status === "completed" || job.status === "failed") throw new AppError("CONFLICT", "This job has already ended.");
  const tooLate = new AppError("CONFLICT", "Too late to cancel: it is already being made.");
  const model = findModel(job.modelId);
  if (job.status === "processing") {
    if (!model || !job.providerRequestId) throw tooLate;
    const stopped = await providers[model.provider].cancel(await toProviderJob(db, job, model)).catch(() => false);
    if (!stopped) throw tooLate;
  }
  await db.transaction(async (tx) => {
    // A job still waiting must not have been picked up in the meantime.
    const free = job.status === "queued" ? or(isNull(jobs.lockedUntil), lt(jobs.lockedUntil, sql`now()`)) : undefined;
    const [ended] = await tx.update(jobs).set({ status: "cancelled", finishedAt: new Date(), lockedUntil: null }).where(and(eq(jobs.id, job.id), eq(jobs.status, job.status), free)).returning();
    if (!ended) throw tooLate;
    await settle(tx, workspaceId, job.id, 0, "Job cancelled");
    await tx.insert(jobEvents).values({ jobId: job.id, step: "cancelled, credits returned" });
  });
}

/** A provider says a job is ready: look at it now rather than at the next check. */
export async function wake(db: Db, requestId: string): Promise<void> {
  await db.update(jobs).set({ nextRunAt: new Date() }).where(and(eq(jobs.providerRequestId, requestId), eq(jobs.status, "processing"), gt(jobs.nextRunAt, sql`now()`)));
}

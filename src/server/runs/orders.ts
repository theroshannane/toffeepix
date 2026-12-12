import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Aspect, Quality } from "@/lib/models";
import { PLANS } from "@/lib/plans";
import { MAX_TEXT, readDialogue } from "@/lib/sound";
import type { AudioUse } from "@/lib/models";
import { schema, type Db } from "../db/client";
import { assertReady, planEdit, type EditAsk } from "../edits";
import { AppError } from "../errors";
import { chooseFor, createJob, type Actor, type Job, type NewJob } from "../jobs";
import { dress, findLook } from "../looks";
import { assertRoom } from "../storage";
import { committed, type Run } from "./store";

const { assets, jobs } = schema;
export type Asset = typeof assets.$inferSelect;
/** Something to make, ready to be priced and started. */
export type Order = Omit<NewJob, "idempotencyKey" | "runId">;

const MOST_REFERENCES = 4;
const STILL_SECONDS = 4;
const LONGEST_FILM = 120;
const UNDER_VOICE = 0.22;
const ALONE = 0.9;
const MOST_PROMPT = 4000;

/** The files asked for that still exist, in order. */
export async function filesOf(db: Db, workspaceId: string, ids: readonly string[]): Promise<Asset[]> {
  if (ids.length === 0) return [];
  const rows = await db.select().from(assets).where(and(inArray(assets.id, [...ids]), eq(assets.workspaceId, workspaceId), isNull(assets.deletedAt)));
  return [...new Set(ids)].flatMap((id) => rows.find((r) => r.id === id) ?? []);
}

const words = (text: string): string => { const t = text.trim().slice(0, MOST_PROMPT); if (t.length < 3) throw new AppError("INVALID", "There are no words to work from."); return t; };

export async function pictureOrder(db: Db, workspaceId: string, a: { prompt: string; files: string[]; aspect: Aspect; quality: Quality; lookId?: string }): Promise<Order> {
  const prompt = words(a.prompt);
  const references = (await filesOf(db, workspaceId, a.files)).filter((f) => f.kind === "image").slice(0, MOST_REFERENCES).map((f) => f.id);
  const look = a.lookId ? await findLook(db, workspaceId, a.lookId) : null;
  return { kind: "image", quality: a.quality, prompt, aspect: a.aspect, durationSec: 0, references, ...(look ? dress({ prompt, references, kind: "image" }, look, MOST_REFERENCES) : {}) };
}

export async function videoOrder(db: Db, workspaceId: string, a: { prompt: string; files: string[]; aspect: Aspect; quality: Quality; seconds: number }): Promise<Order> {
  const references = (await filesOf(db, workspaceId, a.files)).filter((f) => f.kind === "image").slice(0, 1).map((f) => f.id);
  return { kind: "video", quality: a.quality, prompt: words(a.prompt), aspect: a.aspect, durationSec: a.seconds, references };
}

export function soundOrder(a: { use: AudioUse; text: string; voice: string; seconds: number; quality?: Quality }): Order {
  const text = words(a.text).slice(0, MAX_TEXT[a.use]);
  const isTalk = a.use === "voice" && readDialogue(text) !== null;
  return { kind: "audio", quality: a.quality ?? "standard", prompt: text, aspect: "1:1", durationSec: a.use === "voice" ? 0 : a.seconds, references: [], sound: { use: a.use, voices: a.use === "voice" ? (isTalk ? [a.voice, "Kore"].slice(0, 2) : [a.voice]) : [], style: "", loop: false } };
}

export async function editOrder(db: Db, workspaceId: string, ask: EditAsk): Promise<Order> {
  const order = await planEdit(db, workspaceId, ask);
  assertReady(ask);
  return order;
}

/** Puts clips and stills one after another. Stills stretch so that a voice is never cut short. */
export async function joinOrder(db: Db, workspaceId: string, a: { files: string[]; voice: string[]; music: string[]; aspect: Aspect; keepSound: boolean; title: string }): Promise<Order> {
  const clips = (await filesOf(db, workspaceId, a.files)).filter((f) => f.kind === "image" || f.kind === "video");
  if (clips.length === 0) throw new AppError("INVALID", "There are no clips or pictures to join.");
  const [voice] = (await filesOf(db, workspaceId, a.voice)).filter((f) => f.kind === "audio");
  const [music] = (await filesOf(db, workspaceId, a.music)).filter((f) => f.kind === "audio");
  const natural = clips.map((f) => (f.kind === "video" ? Math.max(1, (f.durationMs ?? STILL_SECONDS * 1000) / 1000) : STILL_SECONDS));
  const total = natural.reduce((sum, s) => sum + s, 0);
  const short = Math.max(0, (voice ? (voice.durationMs ?? 0) / 1000 + 0.6 : 0) - total);
  const stills = clips.filter((f) => f.kind === "image").length;
  const seconds = natural.map((s, i) => s + (stills > 0 ? (clips[i]!.kind === "image" ? short / stills : 0) : i === natural.length - 1 ? short : 0));
  const length = seconds.reduce((sum, s) => sum + s, 0);
  if (length > LONGEST_FILM) throw new AppError("INVALID", `That would be longer than ${LONGEST_FILM} seconds.`);
  return {
    kind: "video", quality: "standard", modelId: "film-cut", prompt: "", title: a.title.slice(0, 100), aspect: a.aspect, durationSec: length, references: [],
    cut: { clips: clips.map((f, i) => ({ assetId: f.id, seconds: seconds[i]!, caption: "" })), voice: voice ? [{ assetId: voice.id, atSec: 0.2 }] : [], music: music ? { assetId: music.id, volume: voice ? UNDER_VOICE : ALONE } : null, keepSound: a.keepSound, captions: false },
  };
}

export const priceOf = async (db: Db, order: Order): Promise<number> => (await chooseFor(db, order)).credits;

/** Why a job may not start yet. */
export interface Blocked { why: "budget" | "credits" | "busy"; price: number; text: string }

/** Starts a job if the run may spend what it costs. The key makes a second try the same job. */
export async function placeOrder(db: Db, who: Actor, run: Run, key: string, order: Order): Promise<Job | Blocked> {
  const idempotencyKey = `run:${run.id}:${key}`;
  const [already] = await db.select().from(jobs).where(and(eq(jobs.workspaceId, who.workspaceId), eq(jobs.idempotencyKey, idempotencyKey)));
  if (already) return already;
  const price = await priceOf(db, order);
  const used = await committed(db, run.id);
  if (used + price > run.budget) return { why: "budget", price, text: `This costs ${price} ${price === 1 ? "credit" : "credits"}. The run may spend ${run.budget} and ${used === 0 ? "has spent none" : `${used} ${used === 1 ? "is" : "are"} used`}.` };
  await assertRoom(db, who.workspaceId, PLANS[who.plan].storageMb);
  try {
    return await db.transaction((tx) => createJob(tx, who, { ...order, projectId: run.projectId ?? order.projectId ?? null, runId: run.id, idempotencyKey }));
  } catch (error) {
    if (error instanceof AppError && error.code === "INSUFFICIENT_CREDITS") return { why: "credits", price, text: `${error.message} Add credits, then say yes.` };
    if (error instanceof AppError && error.code === "TOO_MANY_JOBS") return { why: "busy", price, text: error.message };
    throw error;
  }
}

export const isBlocked = (made: Job | Blocked): made is Blocked => "why" in made;

/** How the jobs of a step are getting on. */
export async function jobsDone(db: Db, ids: readonly string[]): Promise<{ state: "going" } | { state: "done"; files: string[] } | { state: "failed"; error: string }> {
  const rows = await db.select({ id: jobs.id, status: jobs.status, error: jobs.errorMessage, asset: assets.id }).from(jobs).leftJoin(assets, and(eq(assets.jobId, jobs.id), isNull(assets.deletedAt))).where(inArray(jobs.id, [...ids]));
  if (rows.some((r) => r.status === "queued" || r.status === "processing")) return { state: "going" };
  const files = ids.flatMap((id) => rows.find((r) => r.id === id)?.asset ?? []);
  return files.length > 0 ? { state: "done", files } : { state: "failed", error: rows.find((r) => r.error)?.error ?? "It was cancelled." };
}

import { and, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { ASPECTS, SIZES, type Aspect } from "@/lib/models";
import { PLANS } from "@/lib/plans";
import { MAX_TEXT, readDialogue, SOUND_RIGHTS, VOICE_IDS } from "@/lib/sound";
import { balance } from "../credits";
import type { Cut } from "../cut";
import { schema, type Db } from "../db/client";
import { AppError } from "../errors";
import { createJob, chooseFor } from "../jobs";
import { limit } from "../ops";
import { assertRoom } from "../storage";
import { body, Id, idParam, ok, type ApiEnv } from "./base";
import { showJob } from "./work";

const { assets } = schema;
const HOUR = 3600;

const Wanted = z.object({
  use: z.enum(["voice", "music", "sound"]), quality: z.enum(["economy", "standard", "premium"]).default("standard"), text: z.string().trim().max(3000).default(""),
  voices: z.array(z.enum(VOICE_IDS)).max(2).default([]), style: z.string().trim().max(300).default(""), loop: z.boolean().default(false), durationSec: z.number().min(0).max(120).default(0),
});
type Wanted = z.infer<typeof Wanted>;

/** Sounds have no shape, but every job records one. */
const asJob = (want: Wanted) => ({
  kind: "audio" as const, quality: want.quality, prompt: want.text, aspect: "1:1" as const, durationSec: want.durationSec, references: [],
  sound: { use: want.use, voices: want.use === "voice" ? want.voices : [], style: want.use === "voice" ? want.style : "", loop: want.use === "sound" && want.loop },
});

export const sound = new Hono<ApiEnv>();

sound.post("/sound/estimate", async (c) => {
  const { db, who } = c.var;
  const want = await body(c, Wanted);
  const have = await balance(db, who.workspaceId);
  const best = await chooseFor(db, asJob(want)).catch((error) => { if (error instanceof AppError && error.code === "NO_MODEL") return null; throw error; });
  if (!best) return ok(c, { model: null, credits: 0, balance: have, enough: false, durationSec: 0, rights: "" });
  return ok(c, { model: best.model.name, credits: best.credits, balance: have, enough: best.credits <= have, durationSec: best.durationSec, rights: SOUND_RIGHTS[want.use] });
});

sound.post("/sound", async (c) => {
  const { db, who } = c.var;
  const { projectId, idempotencyKey, ...want } = await body(c, Wanted.extend({ projectId: Id.nullish(), idempotencyKey: z.string().min(8).max(80) }));
  if (want.text.length < 2) throw new AppError("INVALID", want.use === "voice" ? "Write what to say" : "Describe the sound you want");
  if (want.text.length > MAX_TEXT[want.use]) throw new AppError("INVALID", `That is too long. Keep it under ${MAX_TEXT[want.use]} letters.`);
  if (want.voices.length === 2 && !readDialogue(want.text)) throw new AppError("INVALID", "For two voices, start each line with a name, like \"Asha: Hello\". Use exactly two names.");
  await limit(db, `jobs:${who.workspaceId}`, 120, HOUR);
  await assertRoom(db, who.workspaceId, PLANS[who.plan].storageMb);
  const job = await db.transaction((tx) => createJob(tx, who, { ...asJob(want), projectId: projectId ?? null, idempotencyKey }));
  return ok(c, showJob(job, null), 201);
});

async function ownFile(db: Db, workspaceId: string, id: string, kind: "audio" | "video") {
  const [asset] = await db.select().from(assets).where(and(eq(assets.id, id), eq(assets.workspaceId, workspaceId), eq(assets.kind, kind), isNull(assets.deletedAt)));
  if (!asset) throw new AppError("NOT_FOUND", kind === "audio" ? "Sound not found" : "Video not found");
  return asset;
}

export const nearestAspect = (width: number | null, height: number | null): Aspect => {
  const ratio = (width ?? 16) / (height ?? 9);
  const off = (a: Aspect) => Math.abs(Math.log(SIZES[a][0] / SIZES[a][1] / ratio));
  return [...ASPECTS].sort((a, b) => off(a) - off(b))[0]!;
};

/** Putting films together is free, but it keeps our server busy. */
export const CUTS_PER_HOUR = 30;
const UNDER = 0.35;
const ALONE = 0.9;

/** Lays a sound over a video. Makes a new video; the first stays as it was. */
sound.post("/videos/:id/sound", async (c) => {
  const { db, who } = c.var;
  const { audioId, keepSound, idempotencyKey } = await body(c, z.object({ audioId: Id, keepSound: z.boolean().default(false), idempotencyKey: z.string().min(8).max(80) }));
  const [video, audio] = [await ownFile(db, who.workspaceId, idParam(c), "video"), await ownFile(db, who.workspaceId, audioId, "audio")];
  await limit(db, `cuts:${who.workspaceId}`, CUTS_PER_HOUR, HOUR);
  await assertRoom(db, who.workspaceId, PLANS[who.plan].storageMb);
  const seconds = (video.durationMs ?? 0) / 1000;
  const isMusic = audio.details.use === "music" || audio.source === "upload";
  const cut: Cut = {
    clips: [{ assetId: video.id, seconds, caption: "" }], captions: false, keepSound, untouched: true,
    voice: isMusic ? [] : [{ assetId: audio.id, atSec: 0 }], music: isMusic ? { assetId: audio.id, volume: keepSound ? UNDER : ALONE } : null,
  };
  const job = await db.transaction((tx) => createJob(tx, who, { kind: "video", quality: "standard", modelId: "film-cut", prompt: "", title: `${video.title.slice(0, 90)} with sound`, aspect: nearestAspect(video.width, video.height), durationSec: seconds, references: [], cut, projectId: video.projectId, idempotencyKey }));
  return ok(c, showJob(job, null), 201);
});

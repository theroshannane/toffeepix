import { isDeepStrictEqual } from "node:util";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { buildCut, shotState, voiceFor, type FilmContent, type FilmJob } from "@/lib/film";
import { PLANS } from "@/lib/plans";
import { cast, type Character } from "../characters";
import { balance } from "../credits";
import { cutAssetIds, cutSeconds, subtitles } from "../cut";
import { schema, type Db, type Executor } from "../db/client";
import { AppError } from "../errors";
import { draftFilm, filmCast, FilmChange, filmPrices, FilmRequest, frameOrder, lineOrder, musicOrder, takeOrder, voicesOf } from "../films";
import { createJob, chooseFor, type Actor, type JobInput, type NewJob } from "../jobs";
import { audit, limit, track } from "../ops";
import { assertRoom, filePath } from "../storage";
import type { Session } from "../session";
import { zipStream, type ZipEntry } from "../zip";
import { body, idParam, ok, type ApiEnv } from "./base";
import { downloadName } from "./files";
import { CUTS_PER_HOUR } from "./sound";
import { listJobs } from "./work";

const { assets, films, jobs, projects } = schema;
const HOUR = 3600;
const MAX_FILMS = 100;
const MAX_JOBS = 400;
const MAX_FILM_SECONDS = 180;
const MAX_EXPORT = 400 * 1024 * 1024;
type FilmRow = typeof films.$inferSelect;

const contentOf = (row: FilmRow) => row.content as unknown as FilmContent;
const stored = (content: FilmContent) => content as unknown as Record<string, unknown>;
const mine = (workspaceId: string, id: string) => and(eq(films.id, id), eq(films.workspaceId, workspaceId));

async function ownFilm(db: Executor, workspaceId: string, id: string): Promise<FilmRow> {
  const [row] = await db.select().from(films).where(mine(workspaceId, id));
  if (!row) throw new AppError("NOT_FOUND", "Film not found");
  return row;
}

const jobsOf = (db: Db, id: string) => listJobs(db, eq(jobs.filmId, id), MAX_JOBS);

/** True when the newest finished film already has every edit in it. */
async function isCutCurrent(db: Db, id: string, cut: ReturnType<typeof buildCut>): Promise<boolean> {
  const [latest] = await db.select({ input: jobs.input }).from(jobs).where(and(eq(jobs.filmId, id), eq(jobs.status, "completed"), sql`${jobs.input}->>'part' = 'cut'`)).orderBy(desc(jobs.createdAt)).limit(1);
  return !!cut && !!latest && isDeepStrictEqual((latest.input as unknown as JobInput).cut, cut);
}

async function showFilm(db: Db, row: FilmRow, who: Session) {
  const content = contentOf(row);
  const people = await filmCast(db, who.workspaceId, content);
  const made = await jobsOf(db, row.id);
  const voices = voicesOf(people);
  return { id: row.id, title: row.title, sample: row.sample, projectId: row.projectId, content, voices, prices: await filmPrices(db, content, people), balance: await balance(db, who.workspaceId), jobs: made, isCurrent: await isCutCurrent(db, row.id, buildCut(content, made, voices)) };
}

export const cinema = new Hono<ApiEnv>();

cinema.get("/films", async (c) => {
  const { db, who } = c.var;
  const rows = await db.select().from(films).where(eq(films.workspaceId, who.workspaceId)).orderBy(desc(films.updatedAt)).limit(MAX_FILMS);
  const pictures = rows.length === 0 ? [] : await db.select({ filmId: jobs.filmId, id: assets.id, kind: assets.kind, deletedAt: assets.deletedAt }).from(assets).innerJoin(jobs, eq(jobs.id, assets.jobId)).where(and(inArray(jobs.filmId, rows.map((r) => r.id)), inArray(assets.kind, ["image", "video"]))).orderBy(desc(assets.createdAt)).limit(1000);
  return ok(c, rows.map((r) => ({ id: r.id, title: r.title, logline: contentOf(r).logline, style: contentOf(r).style, shots: contentOf(r).shots.filter((s) => s.include).length, updatedAt: r.updatedAt, covers: pictures.filter((p) => p.filmId === r.id && !p.deletedAt).slice(0, 3).map((p) => p.id) })));
});

cinema.post("/films", async (c) => {
  const { db, who } = c.var;
  const want = await body(c, FilmRequest);
  await limit(db, `plans:${who.workspaceId}`, 20, HOUR);
  const people = await cast(db, who.workspaceId, want.characterIds);
  if (want.projectId) {
    const [project] = await db.select({ id: projects.id }).from(projects).where(and(eq(projects.id, want.projectId), eq(projects.workspaceId, who.workspaceId)));
    if (!project) throw new AppError("NOT_FOUND", "Project not found");
  }
  const have = await db.select({ id: films.id }).from(films).where(eq(films.workspaceId, who.workspaceId));
  if (have.length >= MAX_FILMS) throw new AppError("CONFLICT", `You can keep ${MAX_FILMS} films. Delete one first.`);
  const draft = await draftFilm(want, people);
  const [row] = await db.insert(films).values({ workspaceId: who.workspaceId, userId: who.userId, projectId: want.projectId ?? null, title: draft.title, content: stored(draft.content), sample: draft.sample }).returning();
  await track(db, "film_drafted", who, { style: want.style, sample: draft.sample });
  return ok(c, { id: row!.id }, 201);
});

cinema.get("/films/:id", async (c) => ok(c, await showFilm(c.var.db, await ownFilm(c.var.db, c.var.who.workspaceId, idParam(c)), c.var.who)));

cinema.patch("/films/:id", async (c) => {
  const { db, who } = c.var;
  const id = idParam(c);
  const { title, ...change } = await body(c, FilmChange);
  if (change.shots && new Set(change.shots.map((s) => s.id)).size !== change.shots.length) throw new AppError("INVALID", "Two shots share the same id");
  const row = await db.transaction(async (tx) => {
    const [locked] = await tx.select().from(films).where(mine(who.workspaceId, id)).for("update");
    if (!locked) throw new AppError("NOT_FOUND", "Film not found");
    const [saved] = await tx.update(films).set({ content: stored({ ...contentOf(locked), ...change }), ...(title ? { title } : {}), updatedAt: new Date() }).where(eq(films.id, id)).returning();
    return saved!;
  });
  return ok(c, await showFilm(db, row, who));
});

cinema.delete("/films/:id", async (c) => {
  const { db, who } = c.var;
  const row = await ownFilm(db, who.workspaceId, idParam(c));
  await db.delete(films).where(eq(films.id, row.id));
  return ok(c, { deleted: true });
});

/* ---------- Making ---------- */

const Make = z.object({ what: z.enum(["frames", "takes", "lines", "music", "cut"]), shotIds: z.array(z.string().max(40)).max(12).default([]), total: z.number().int().min(0), idempotencyKey: z.string().min(8).max(80) });
type Make = z.infer<typeof Make>;
type Order = Omit<NewJob, "idempotencyKey" | "projectId" | "filmId">;

function cutOrder(row: FilmRow, content: FilmContent, made: FilmJob[], voices: Record<string, string>): Order {
  const cut = buildCut(content, made, voices);
  if (!cut) throw new AppError("INVALID", "Every shot needs a picture or a clip first.");
  const seconds = cutSeconds(cut);
  if (seconds > MAX_FILM_SECONDS) throw new AppError("INVALID", `Films can be up to ${MAX_FILM_SECONDS / 60} minutes long.`);
  return { kind: "video", quality: "standard", modelId: "film-cut", prompt: "", title: row.title, aspect: content.aspect, durationSec: seconds, references: [], cut, part: "cut" };
}

/** What to make, in order. Only shots that are in the film count. */
function ordersFor(want: Make, row: FilmRow, content: FilmContent, made: FilmJob[], people: Character[]): Order[] {
  const voices = voicesOf(people);
  if (want.what === "music") return [musicOrder(content)];
  if (want.what === "cut") return [cutOrder(row, content, made, voices)];
  const shots = content.shots.filter((s) => s.include && want.shotIds.includes(s.id));
  if (want.what === "frames") return shots.map((s) => frameOrder(content, s, people));
  if (want.what === "lines") return shots.filter((s) => s.line && voiceFor(s, content, voices)).map((s) => lineOrder(content, s, people));
  return shots.map((s) => takeOrder(content, s, people, shotState(s, made, voiceFor(s, content, voices)).frame?.id ?? null));
}

/** A fresh try becomes the one that is used, so an earlier hand-picked one is let go. */
function afterMaking(content: FilmContent, want: Make): FilmContent {
  if (want.what === "music") return { ...content, music: { ...content.music, assetId: null } };
  const key = want.what === "frames" ? "frame" : want.what === "takes" ? "take" : null;
  return key ? { ...content, shots: content.shots.map((s) => (want.shotIds.includes(s.id) ? { ...s, [key]: null } : s)) } : content;
}

cinema.post("/films/:id/make", async (c) => {
  const { db, who } = c.var;
  const id = idParam(c);
  const want = await body(c, Make);
  await ownFilm(db, who.workspaceId, id);
  await (want.what === "cut" ? limit(db, `cuts:${who.workspaceId}`, CUTS_PER_HOUR, HOUR) : limit(db, `jobs:${who.workspaceId}`, 120, HOUR));
  await assertRoom(db, who.workspaceId, PLANS[who.plan].storageMb);
  const made = await jobsOf(db, id);
  const row = await db.transaction(async (tx) => {
    const [locked] = await tx.select().from(films).where(mine(who.workspaceId, id)).for("update");
    if (!locked) throw new AppError("NOT_FOUND", "Film not found");
    const content = contentOf(locked);
    const people = await filmCast(tx, who.workspaceId, content);
    const orders = ordersFor(want, locked, content, made, people);
    if (orders.length === 0) throw new AppError("INVALID", "There is nothing to make here.");
    const keys = orders.map((o) => `film:${id}:${want.idempotencyKey}:${o.part}`);
    const already = await tx.select({ id: jobs.id }).from(jobs).where(and(eq(jobs.workspaceId, who.workspaceId), inArray(jobs.idempotencyKey, keys)));
    // The same press arriving twice: everything it asked for is under way.
    if (already.length > 0) return locked;
    let price = 0;
    for (const order of orders) price += (await chooseFor(tx, order)).credits;
    if (price > want.total) throw new AppError("CONFLICT", `The price is now ${price} credits. Check it and press again.`, { total: price });
    const projectId = locked.projectId ?? (await tx.insert(projects).values({ workspaceId: who.workspaceId, name: locked.title, brief: content.logline, createdBy: who.userId }).returning())[0]!.id;
    const actor: Actor = who;
    for (const [i, order] of orders.entries()) await createJob(tx, actor, { ...order, projectId, filmId: id, idempotencyKey: keys[i]! });
    await audit(tx, `film.${want.what}`, who, id, { credits: price, jobs: orders.length });
    const [saved] = await tx.update(films).set({ projectId, content: stored(afterMaking(content, want)), updatedAt: new Date() }).where(eq(films.id, id)).returning();
    return saved!;
  });
  return ok(c, await showFilm(db, row, who));
});

/* ---------- Export ---------- */

function script(row: FilmRow, content: FilmContent): string {
  const shots = content.shots.filter((s) => s.include).map((s, i) => [`## ${i + 1}. ${s.title}`, s.scene, s.action, [s.camera, s.light].filter(Boolean).join(". "), s.line ? `> ${s.line}` : ""].filter(Boolean).join("\n\n"));
  return [`# ${row.title}`, content.logline, `Look: ${content.look}`, ...shots].filter(Boolean).join("\n\n");
}

cinema.get("/films/:id/export", async (c) => {
  const { db, who } = c.var;
  const row = await ownFilm(db, who.workspaceId, idParam(c));
  await limit(db, `exports:${who.workspaceId}`, 20, HOUR);
  const content = contentOf(row);
  const made = await jobsOf(db, row.id);
  const voices = voicesOf(await filmCast(db, who.workspaceId, content));
  const cut = buildCut(content, made, voices);
  const film = made.find((j) => j.part === "cut" && j.asset)?.asset ?? null;
  const ids = [...(film ? [film.id] : []), ...(cut ? cutAssetIds(cut) : [])];
  const rows = ids.length === 0 ? [] : await db.select().from(assets).where(and(inArray(assets.id, ids), eq(assets.workspaceId, who.workspaceId)));
  if (rows.reduce((sum, a) => sum + a.bytes, 0) > MAX_EXPORT) throw new AppError("INVALID", "This is too big for one download. Download the files one by one.");
  const path = (id: string) => { const a = rows.find((r) => r.id === id); return a && !a.deletedAt ? a : null; };
  const two = (n: number) => String(n).padStart(2, "0");
  const entries: ZipEntry[] = [{ name: "script.md", text: script(row, content) }, ...(cut ? [{ name: "subtitles.srt", text: subtitles(cut) }] : [])];
  const add = (folder: string, label: string, id: string) => { const a = path(id); if (a) entries.push({ name: `${folder}${downloadName(label, a.mime)}`, path: filePath(a.storageKey) }); };
  if (film) add("", row.title, film.id);
  const shots = content.shots.filter((s) => s.include);
  cut?.clips.forEach((clip, i) => add("clips/", `${two(i + 1)} ${shots[i]?.title ?? ""}`, clip.assetId));
  cut?.voice.forEach((v, i) => add("sound/", `Voice ${two(i + 1)}`, v.assetId));
  if (cut?.music) add("sound/", "Music", cut.music.assetId);
  await track(db, "film_exported", who);
  return new Response(zipStream(entries), { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`${downloadName(row.title, "").replace(/\.bin$/, "")}.zip`)}`, "Cache-Control": "private, no-store" } });
});

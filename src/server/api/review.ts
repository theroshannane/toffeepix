import { and, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { Hono, type MiddlewareHandler } from "hono";
import { z } from "zod";
import { schema, type Db } from "../db/client";
import { env } from "../env";
import { AppError } from "../errors";
import { audit, limit } from "../ops";
import { emit } from "../hooks";
import { hashToken, looksLikeToken, newToken } from "../tokens";
import { body, Id, idParam, ok, query, type ApiEnv } from "./base";
import { downloadName, serveFile, serveThumb } from "./files";

const { assets, projects, shareAnswers, shares } = schema;
const HOUR = 3600;
const MOST_FILES = 60;
const MOST_ANSWERS = 1000;

/* ---------- For the team ---------- */

export const sharing = new Hono<ApiEnv>();

async function ownProject(db: Db, workspaceId: string, id: string) {
  const [row] = await db.select().from(projects).where(and(eq(projects.id, id), eq(projects.workspaceId, workspaceId)));
  if (!row) throw new AppError("NOT_FOUND", "Project not found");
  return row;
}

sharing.post("/projects/:id/shares", async (c) => {
  const { db, who } = c.var;
  const project = await ownProject(db, who.workspaceId, idParam(c));
  const want = await body(c, z.object({ assetIds: z.array(Id).min(1, "Choose at least one file").max(MOST_FILES), note: z.string().trim().max(1000).default(""), mayDownload: z.boolean().default(false), days: z.number().int().min(1).max(60).default(14) }));
  await limit(db, `shares:${who.workspaceId}`, 60, 24 * HOUR);
  const found = await db.select({ id: assets.id }).from(assets).where(and(inArray(assets.id, want.assetIds), eq(assets.workspaceId, who.workspaceId), isNull(assets.deletedAt)));
  if (found.length !== new Set(want.assetIds).size) throw new AppError("NOT_FOUND", "A file is missing");
  const { token, hash } = newToken();
  const [row] = await db.insert(shares).values({ workspaceId: who.workspaceId, projectId: project.id, tokenHash: hash, assetIds: [...new Set(want.assetIds)], note: want.note, mayDownload: want.mayDownload, createdBy: who.userId, expiresAt: new Date(Date.now() + want.days * 24 * HOUR * 1000) }).returning();
  await audit(db, "share.created", who, row!.id, { files: row!.assetIds.length });
  return ok(c, { id: row!.id, link: `${env.appUrl}/review/${token}` }, 201);
});

sharing.get("/projects/:id/shares", async (c) => {
  const { db, who } = c.var;
  const project = await ownProject(db, who.workspaceId, idParam(c));
  const rows = await db.select().from(shares).where(eq(shares.projectId, project.id)).orderBy(desc(shares.createdAt)).limit(30);
  const answers = rows.length === 0 ? [] : await db.select().from(shareAnswers).where(inArray(shareAnswers.shareId, rows.map((r) => r.id))).orderBy(desc(shareAnswers.createdAt)).limit(500);
  return ok(c, rows.map((r) => ({ id: r.id, note: r.note, assetIds: r.assetIds, mayDownload: r.mayDownload, expiresAt: r.expiresAt, closed: r.closedAt !== null, createdAt: r.createdAt, answers: answers.filter((a) => a.shareId === r.id).map(({ shareId: _, ...a }) => a) })));
});

sharing.delete("/shares/:id", async (c) => {
  const { db, who } = c.var;
  await db.update(shares).set({ closedAt: new Date() }).where(and(eq(shares.id, idParam(c)), eq(shares.workspaceId, who.workspaceId)));
  return ok(c, { closed: true });
});

/* ---------- For the client, with no account ---------- */

type Share = typeof shares.$inferSelect;
async function openShare(db: Db, token: string): Promise<Share> {
  const [row] = looksLikeToken(token) ? await db.select().from(shares).where(and(eq(shares.tokenHash, hashToken(token)), isNull(shares.closedAt), gt(shares.expiresAt, new Date()))) : [];
  if (!row) throw new AppError("NOT_FOUND", "This link has been closed or has run out. Ask for a new one.");
  return row;
}

const showFile = (token: string) => (a: typeof assets.$inferSelect) => ({ id: a.id, kind: a.kind, title: a.title, mime: a.mime, width: a.width, height: a.height, durationMs: a.durationMs, hasPoster: a.posterKey !== null, url: `/api/v1/review/${token}/files/${a.id}` });

/** Mounted before sign-in is checked: the token is the only key. */
export function openReview(app: Hono<ApiEnv>, small: MiddlewareHandler): void {
  app.get("/review/:token", async (c) => {
    const { db } = c.var;
    const token = c.req.param("token");
    await limit(db, `review:${hashToken(token).slice(0, 16)}`, 600, HOUR);
    const share = await openShare(db, token);
    const [project] = await db.select({ name: projects.name, client: projects.client }).from(projects).where(eq(projects.id, share.projectId));
    const files = (await db.select().from(assets).where(and(inArray(assets.id, share.assetIds), isNull(assets.deletedAt)))).sort((a, b) => share.assetIds.indexOf(a.id) - share.assetIds.indexOf(b.id));
    const answers = await db.select({ assetId: shareAnswers.assetId, who: shareAnswers.who, verdict: shareAnswers.verdict, text: shareAnswers.text, createdAt: shareAnswers.createdAt }).from(shareAnswers).where(eq(shareAnswers.shareId, share.id)).orderBy(shareAnswers.createdAt).limit(500);
    return c.json({ success: true, data: { project: project?.name ?? "", client: project?.client ?? "", note: share.note, mayDownload: share.mayDownload, expiresAt: share.expiresAt, files: files.map(showFile(token)), answers } });
  });

  app.get("/review/:token/files/:id", async (c) => {
    const { db } = c.var;
    const share = await openShare(db, c.req.param("token"));
    const id = idParam(c);
    if (!share.assetIds.includes(id)) throw new AppError("NOT_FOUND", "Not found");
    const [asset] = await db.select().from(assets).where(and(eq(assets.id, id), eq(assets.workspaceId, share.workspaceId), isNull(assets.deletedAt)));
    if (!asset) throw new AppError("NOT_FOUND", "Not found");
    const { w, download } = query(c, z.object({ w: z.coerce.number().int().optional(), download: z.literal("1").optional() }));
    if (w) { const still = asset.kind === "image" ? asset.storageKey : asset.posterKey; if (!still) throw new AppError("NOT_FOUND", "No preview"); return serveThumb(still, w); }
    if (download && !share.mayDownload) throw new AppError("FORBIDDEN", "Downloads are off for this link.");
    return serveFile({ key: asset.storageKey, mime: asset.mime, range: c.req.header("range"), attachment: download ? downloadName(asset.title, asset.mime) : undefined });
  });

  app.post("/review/:token/answers", small, async (c) => {
    const { db } = c.var;
    const token = c.req.param("token");
    await limit(db, `answer:${hashToken(token).slice(0, 16)}`, 120, HOUR);
    const share = await openShare(db, token);
    const want = await body(c, z.object({ who: z.string().trim().min(1, "Say who you are").max(80), assetId: Id, verdict: z.enum(["yes", "change", "comment"]), text: z.string().trim().max(2000).default("") }));
    if (!share.assetIds.includes(want.assetId)) throw new AppError("NOT_FOUND", "That file is not in this link");
    if (want.verdict !== "yes" && want.text.length < 2) throw new AppError("INVALID", "Say what should change");
    const [n] = await db.select({ n: sql<number>`count(*)::int` }).from(shareAnswers).where(eq(shareAnswers.shareId, share.id));
    if ((n?.n ?? 0) >= MOST_ANSWERS) throw new AppError("CONFLICT", "This link has had too many answers. Ask for a new one.");
    await db.insert(shareAnswers).values({ shareId: share.id, ...want });
    await emit(db, share.workspaceId, "review.answered", { shareId: share.id, projectId: share.projectId, fileId: want.assetId, verdict: want.verdict, who: want.who, text: want.text });
    // A client's yes counts as the work being approved.
    if (want.verdict === "yes") await db.update(assets).set({ approvedAt: new Date() }).where(and(eq(assets.id, want.assetId), eq(assets.workspaceId, share.workspaceId), isNull(assets.approvedAt)));
    return c.json({ success: true, data: { saved: true } }, 201);
  });
}

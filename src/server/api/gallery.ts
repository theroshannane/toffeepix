import { and, count, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { AGENT_TOOL_IDS, type AgentTool } from "@/lib/agents";
import { agentForSharing, flowForSharing, lookForSharing, starsOf, TEMPLATE_KINDS, type TemplateKind } from "@/lib/templates";
import type { Step } from "@/lib/workflow";
import { schema, type Db } from "../db/client";
import { AppError } from "../errors";
import { audit, limit, track } from "../ops";
import type { Session } from "../session";
import { FlowShape, MOST_AGENTS, MOST_WORKFLOWS } from "./automate";
import { body, Id, idParam, ok, query, type ApiEnv } from "./base";
import { MOST_LOOKS } from "./kit";

const { agents, looks, templateReviews, templates, users, workflows } = schema;
const DAY = 24 * 3600;
const MOST_SHARED = 50;
/** Reports that take a template down until it is looked at again. */
const REPORTS_TO_HIDE = 3;

export const gallery = new Hono<ApiEnv>();
type Template = typeof templates.$inferSelect;

const firstName = (name: string | null) => (name ?? "").trim().split(/\s+/)[0] || "Someone";

async function reviewsOf(db: Db, ids: string[]) {
  if (ids.length === 0) return new Map<string, number[]>();
  const rows = await db.select({ id: templateReviews.templateId, stars: templateReviews.stars }).from(templateReviews).where(inArray(templateReviews.templateId, ids));
  const out = new Map<string, number[]>();
  for (const r of rows) out.set(r.id, [...(out.get(r.id) ?? []), r.stars]);
  return out;
}

function card(t: Template & { author: string | null }, stars: number[], who: Session) {
  return { id: t.id, kind: t.kind, title: t.title, about: t.about, author: firstName(t.author), uses: t.uses, stars: starsOf(stars), reviews: stars.length, status: t.status, mine: t.workspaceId === who.workspaceId, createdAt: t.createdAt, content: t.content };
}

gallery.get("/templates", async (c) => {
  const { db, who } = c.var;
  const { kind, q, mine } = query(c, z.object({ kind: z.enum(TEMPLATE_KINDS as [TemplateKind, ...TemplateKind[]]).optional(), q: z.string().trim().max(80).optional(), mine: z.literal("1").optional() }));
  const seen = mine ? eq(templates.workspaceId, who.workspaceId) : or(eq(templates.status, "live"), eq(templates.workspaceId, who.workspaceId));
  const words = q ? or(ilike(templates.title, `%${q.replace(/[%_\\]/g, "")}%`), ilike(templates.about, `%${q.replace(/[%_\\]/g, "")}%`)) : undefined;
  const rows = await db.select({ t: templates, author: users.name }).from(templates).leftJoin(users, eq(users.id, templates.userId))
    .where(and(seen, kind ? eq(templates.kind, kind) : undefined, words)).orderBy(desc(templates.uses), desc(templates.createdAt)).limit(120);
  const stars = await reviewsOf(db, rows.map((r) => r.t.id));
  return ok(c, rows.map((r) => card({ ...r.t, author: r.author }, stars.get(r.t.id) ?? [], who)));
});

async function seeable(db: Db, who: Session, id: string) {
  const [row] = await db.select({ t: templates, author: users.name }).from(templates).leftJoin(users, eq(users.id, templates.userId)).where(eq(templates.id, id));
  if (!row || (row.t.status !== "live" && row.t.workspaceId !== who.workspaceId && !who.isAdmin)) throw new AppError("NOT_FOUND", "Template not found");
  return row;
}

gallery.get("/templates/:id", async (c) => {
  const { db, who } = c.var;
  const row = await seeable(db, who, idParam(c));
  const reviews = await db.select({ stars: templateReviews.stars, text: templateReviews.text, by: users.name, mine: sql<boolean>`${templateReviews.userId} = ${who.userId}`, at: templateReviews.createdAt }).from(templateReviews)
    .innerJoin(users, eq(users.id, templateReviews.userId)).where(eq(templateReviews.templateId, row.t.id)).orderBy(desc(templateReviews.createdAt)).limit(50);
  return ok(c, { ...card({ ...row.t, author: row.author }, reviews.map((r) => r.stars), who), said: reviews.map((r) => ({ ...r, by: firstName(r.by) })) });
});

const Share = z.object({ kind: z.enum(TEMPLATE_KINDS as [TemplateKind, ...TemplateKind[]]), sourceId: Id, title: z.string().trim().min(3, "Give it a title").max(80), about: z.string().trim().max(400).default("") });

/** What gets shared, read from the person's own copy. */
async function contentFor(db: Db, workspaceId: string, kind: TemplateKind, id: string): Promise<Record<string, unknown>> {
  if (kind === "workflow") {
    const [row] = await db.select().from(workflows).where(and(eq(workflows.id, id), eq(workflows.workspaceId, workspaceId)));
    if (!row) throw new AppError("NOT_FOUND", "Workflow not found");
    return { steps: flowForSharing(FlowShape.parse((row.content as { steps?: unknown }).steps ?? []) as Step[]) };
  }
  if (kind === "agent") {
    const [row] = await db.select().from(agents).where(and(eq(agents.id, id), eq(agents.workspaceId, workspaceId)));
    if (!row) throw new AppError("NOT_FOUND", "Agent not found");
    return { ...agentForSharing(row) };
  }
  const [row] = await db.select().from(looks).where(and(eq(looks.id, id), eq(looks.workspaceId, workspaceId)));
  if (!row) throw new AppError("NOT_FOUND", "Look not found");
  return { ...lookForSharing(row) };
}

gallery.post("/templates", async (c) => {
  const { db, who } = c.var;
  const want = await body(c, Share);
  await limit(db, `share-template:${who.workspaceId}`, 10, DAY);
  const [have] = await db.select({ n: count() }).from(templates).where(eq(templates.workspaceId, who.workspaceId));
  if ((have?.n ?? 0) >= MOST_SHARED) throw new AppError("CONFLICT", `You can share ${MOST_SHARED} templates. Take one down first.`);
  const content = await contentFor(db, who.workspaceId, want.kind, want.sourceId);
  const [row] = await db.insert(templates).values({ workspaceId: who.workspaceId, userId: who.userId, kind: want.kind, title: want.title, about: want.about, content }).returning();
  await track(db, "template_shared", who, { kind: want.kind });
  return ok(c, { id: row!.id, status: row!.status }, 201);
});

gallery.delete("/templates/:id", async (c) => {
  const { db, who } = c.var;
  const [gone] = await db.delete(templates).where(and(eq(templates.id, idParam(c)), eq(templates.workspaceId, who.workspaceId))).returning();
  if (!gone) throw new AppError("NOT_FOUND", "Template not found");
  return ok(c, { deleted: true });
});

const AgentCopy = z.object({ name: z.string().max(60), purpose: z.string().max(200), instructions: z.string().max(4000), tools: z.array(z.enum(AGENT_TOOL_IDS as [AgentTool, ...AgentTool[]])), budget: z.number().int().min(0).max(500), asks: z.enum(["always", "once", "never"]) });
const LookCopy = z.object({ name: z.string().max(60), words: z.string().max(800), colors: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).max(6) });

async function room(db: Db, table: typeof workflows | typeof agents | typeof looks, workspaceId: string, most: number, what: string) {
  const [have] = await db.select({ n: count() }).from(table).where(eq(table.workspaceId, workspaceId));
  if ((have?.n ?? 0) >= most) throw new AppError("CONFLICT", `You can keep ${most} ${what}. Delete one first.`);
}

/** Puts a copy of a template in the person's workspace. */
gallery.post("/templates/:id/install", async (c) => {
  const { db, who } = c.var;
  const { t } = await seeable(db, who, idParam(c));
  await limit(db, `install:${who.workspaceId}`, 60, DAY);
  let made: { kind: TemplateKind; id: string };
  if (t.kind === "workflow") {
    await room(db, workflows, who.workspaceId, MOST_WORKFLOWS, "workflows");
    const steps = FlowShape.parse((t.content as { steps?: unknown }).steps ?? []);
    const [row] = await db.insert(workflows).values({ workspaceId: who.workspaceId, userId: who.userId, name: t.title.slice(0, 80), description: t.about, content: { steps } }).returning();
    made = { kind: "workflow", id: row!.id };
  } else if (t.kind === "agent") {
    await room(db, agents, who.workspaceId, MOST_AGENTS, "agents");
    const a = AgentCopy.parse(t.content);
    const [row] = await db.insert(agents).values({ ...a, workspaceId: who.workspaceId, userId: who.userId }).returning();
    made = { kind: "agent", id: row!.id };
  } else {
    await room(db, looks, who.workspaceId, MOST_LOOKS, "looks");
    const l = LookCopy.parse(t.content);
    const [row] = await db.insert(looks).values({ ...l, workspaceId: who.workspaceId }).returning();
    made = { kind: "look", id: row!.id };
  }
  if (t.workspaceId !== who.workspaceId) await db.update(templates).set({ uses: sql`${templates.uses} + 1` }).where(eq(templates.id, t.id));
  await track(db, "template_installed", who, { kind: t.kind });
  return ok(c, made, 201);
});

gallery.post("/templates/:id/reviews", async (c) => {
  const { db, who } = c.var;
  const { t } = await seeable(db, who, idParam(c));
  if (t.workspaceId === who.workspaceId) throw new AppError("FORBIDDEN", "You cannot review your own template.");
  const want = await body(c, z.object({ stars: z.number().int().min(1).max(5), text: z.string().trim().max(1000).default("") }));
  await limit(db, `review-template:${who.userId}`, 30, DAY);
  await db.insert(templateReviews).values({ templateId: t.id, userId: who.userId, ...want }).onConflictDoUpdate({ target: [templateReviews.templateId, templateReviews.userId], set: { ...want, createdAt: new Date() } });
  return ok(c, { saved: true }, 201);
});

gallery.post("/templates/:id/report", async (c) => {
  const { db, who } = c.var;
  const { t } = await seeable(db, who, idParam(c));
  const { why } = await body(c, z.object({ why: z.string().trim().min(3, "Say what is wrong").max(500) }));
  // Once a month per person per template, so one person cannot take a template down alone.
  await limit(db, `report:${who.userId}:${t.id}`, 1, 30 * DAY);
  const [row] = await db.update(templates).set({ reports: sql`${templates.reports} + 1` }).where(eq(templates.id, t.id)).returning();
  if (row && row.reports >= REPORTS_TO_HIDE && row.status === "live") await db.update(templates).set({ status: "waiting" }).where(eq(templates.id, t.id));
  await audit(db, "template.reported", who, t.id, { why });
  return ok(c, { reported: true });
});

/* ---------- For the owner of the site ---------- */

gallery.get("/admin/templates", async (c) => {
  const { db, who } = c.var;
  if (!who.isAdmin) throw new AppError("NOT_FOUND", "Not found");
  const rows = await db.select({ t: templates, author: users.name }).from(templates).leftJoin(users, eq(users.id, templates.userId)).where(eq(templates.status, "waiting")).orderBy(desc(templates.reports), templates.createdAt).limit(100);
  return ok(c, rows.map((r) => ({ ...card({ ...r.t, author: r.author }, [], who), reports: r.t.reports })));
});

gallery.post("/admin/templates/:id", async (c) => {
  const { db, who } = c.var;
  if (!who.isAdmin) throw new AppError("NOT_FOUND", "Not found");
  const { status } = await body(c, z.object({ status: z.enum(["live", "refused"]) }));
  const [row] = await db.update(templates).set({ status, ...(status === "live" ? { reports: 0 } : {}) }).where(eq(templates.id, idParam(c))).returning();
  if (!row) throw new AppError("NOT_FOUND", "Template not found");
  await audit(db, `template.${status}`, who, row.id);
  return ok(c, { status });
});

import { videoShape } from "@/lib/models";
import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { FONT_IDS } from "@/lib/design";
import { PLANS } from "@/lib/plans";
import { balance } from "../credits";
import { schema, type Db } from "../db/client";
import { AppError } from "../errors";
import { createJob } from "../jobs";
import { audit, limit, track } from "../ops";
import { draftCampaign, draftPlan, quote, revisePlan, Step, type BrandNotes, type PlanContent } from "../planner";
import { readSite } from "../site-reader";
import { assertRoom, filePath } from "../storage";
import type { Session } from "../session";
import { zipStream, type ZipEntry } from "../zip";
import { body, Id, idParam, ok, type ApiEnv } from "./base";
import { downloadName } from "./files";
import { listJobs } from "./work";

const { assets, brands, jobs, plans, projects } = schema;
const HOUR = 3600;
const MAX_EXPORT = 250 * 1024 * 1024;
type PlanRow = typeof plans.$inferSelect;

const contentOf = (row: PlanRow) => row.content as unknown as PlanContent;
const stored = (content: PlanContent) => content as unknown as Record<string, unknown>;

async function ownPlan(db: Db, workspaceId: string, id: string): Promise<PlanRow> {
  const [row] = await db.select().from(plans).where(and(eq(plans.id, id), eq(plans.workspaceId, workspaceId)));
  if (!row) throw new AppError("NOT_FOUND", "Plan not found");
  return row;
}

async function ownBrand(db: Db, workspaceId: string, id: string | null | undefined): Promise<BrandNotes | null> {
  if (!id) return null;
  const [brand] = await db.select().from(brands).where(and(eq(brands.id, id), eq(brands.workspaceId, workspaceId)));
  if (!brand) throw new AppError("NOT_FOUND", "Brand not found");
  return brand;
}

async function showPlan(db: Db, row: PlanRow, who: Session) {
  const content = contentOf(row);
  return {
    id: row.id, kind: row.kind, request: row.request, status: row.status, sample: row.sample, projectId: row.projectId, createdAt: row.createdAt, content,
    quote: await quote(db, content), balance: await balance(db, who.workspaceId), jobs: row.status === "approved" ? await listJobs(db, eq(jobs.planId, row.id), 50) : [],
  };
}

const Quality = z.enum(["economy", "standard", "premium"]).default("standard");
const NewPlan = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("copilot"), request: z.string().trim().min(6, "Say a little more about what you want").max(4000), quality: Quality, brandId: Id.nullish(), projectId: Id.nullish() }),
  z.object({
    kind: z.literal("campaign"), brief: z.string().trim().min(10, "Say a little more about the product").max(4000), objective: z.string().trim().max(120).default("Get more customers"), audience: z.string().trim().max(400).default(""),
    language: z.string().trim().min(2).max(40).default("English"), website: z.string().trim().max(300).default(""), quality: Quality, brandId: Id.nullish(), projectId: Id.nullish(),
  }),
]);

/** A website that cannot be read should not stop the campaign. The person is told. */
async function siteText(website: string): Promise<{ site: string; notes: string[] }> {
  if (!website) return { site: "", notes: [] };
  const site = await readSite(website).catch(() => "");
  return { site, notes: site ? [] : ["We could not read that website, so this uses only your brief."] };
}

export const planning = new Hono<ApiEnv>();

planning.post("/plans", async (c) => {
  const { db, who } = c.var;
  const want = await body(c, NewPlan);
  await limit(db, `plans:${who.workspaceId}`, 20, HOUR);
  const brand = await ownBrand(db, who.workspaceId, want.brandId);
  if (want.projectId) await ownProjectId(db, who.workspaceId, want.projectId);
  const read = want.kind === "campaign" ? await siteText(want.website || brand?.website || "") : null;
  const draft = want.kind === "copilot" ? await draftPlan(want.request, want.quality, brand) : await draftCampaign({ brief: want.brief, objective: want.objective, audience: want.audience, language: want.language, site: read?.site ?? "" }, want.quality, brand);
  const content: PlanContent = read && read.notes.length > 0 ? { ...draft.content, notes: read.notes } : draft.content;
  const [row] = await db.insert(plans).values({ workspaceId: who.workspaceId, userId: who.userId, projectId: want.projectId ?? null, kind: want.kind, request: want.kind === "copilot" ? want.request : want.brief, content: stored(content), sample: draft.sample }).returning();
  await track(db, "plan_drafted", who, { kind: want.kind, sample: draft.sample });
  return ok(c, { id: row!.id }, 201);
});

async function ownProjectId(db: Db, workspaceId: string, id: string): Promise<void> {
  const [found] = await db.select({ id: projects.id }).from(projects).where(and(eq(projects.id, id), eq(projects.workspaceId, workspaceId)));
  if (!found) throw new AppError("NOT_FOUND", "Project not found");
}

planning.get("/plans", async (c) => {
  const { db, who } = c.var;
  const rows = await db.select().from(plans).where(eq(plans.workspaceId, who.workspaceId)).orderBy(desc(plans.createdAt)).limit(50);
  return ok(c, rows.map((row) => ({ id: row.id, kind: row.kind, status: row.status, title: contentOf(row).title, pieces: contentOf(row).steps.filter((s) => s.include).length, createdAt: row.createdAt })));
});

planning.get("/plans/:id", async (c) => ok(c, await showPlan(c.var.db, await ownPlan(c.var.db, c.var.who.workspaceId, idParam(c)), c.var.who)));

const stillDraft = eq(plans.status, "draft");
async function saveContent(db: Db, row: PlanRow, content: PlanContent, sample = row.sample): Promise<PlanRow> {
  const [saved] = await db.update(plans).set({ content: stored(content), sample, updatedAt: new Date() }).where(and(eq(plans.id, row.id), stillDraft)).returning();
  if (!saved) throw new AppError("CONFLICT", "This plan is already approved. Start a new one to change it.");
  return saved;
}

planning.patch("/plans/:id", async (c) => {
  const { db, who } = c.var;
  const row = await ownPlan(db, who.workspaceId, idParam(c));
  const { title, steps } = await body(c, z.object({ title: z.string().trim().min(1).max(120).optional(), steps: z.array(Step).min(1).max(12).optional() }));
  if (steps && new Set(steps.map((s) => s.id)).size !== steps.length) throw new AppError("INVALID", "Two pieces share the same id");
  return ok(c, await showPlan(db, await saveContent(db, row, { ...contentOf(row), ...(title ? { title } : {}), ...(steps ? { steps } : {}) }), who));
});

planning.post("/plans/:id/revise", async (c) => {
  const { db, who } = c.var;
  const row = await ownPlan(db, who.workspaceId, idParam(c));
  const { instruction } = await body(c, z.object({ instruction: z.string().trim().min(3, "Say what to change").max(1000) }));
  if (row.status !== "draft") throw new AppError("CONFLICT", "This plan is already approved. Start a new one to change it.");
  await limit(db, `plans:${who.workspaceId}`, 20, HOUR);
  const draft = await revisePlan(contentOf(row), instruction);
  return ok(c, await showPlan(db, await saveContent(db, row, draft.content, draft.sample), who));
});

/** Approving spends credits, so the price the person saw is sent along and must still hold. */
planning.post("/plans/:id/approve", async (c) => {
  const { db, who } = c.var;
  const id = idParam(c);
  const { total } = await body(c, z.object({ total: z.number().int().min(0) }));
  await ownPlan(db, who.workspaceId, id);
  await assertRoom(db, who.workspaceId, PLANS[who.plan].storageMb);
  const row = await db.transaction(async (tx) => {
    const [locked] = await tx.select().from(plans).where(and(eq(plans.id, id), eq(plans.workspaceId, who.workspaceId))).for("update");
    if (!locked || locked.status === "approved") return locked;
    const content = contentOf(locked);
    const price = await quote(tx, content);
    if (!price.canRun) throw new AppError("NO_MODEL", "Nothing in this plan can be made right now.");
    if (price.total > total) throw new AppError("CONFLICT", `The price changed to ${price.total} credits. Check it and approve again.`, { total: price.total });
    const projectId = locked.projectId ?? (await tx.insert(projects).values({ workspaceId: who.workspaceId, name: content.title, brief: content.summary, createdBy: who.userId }).returning())[0]!.id;
    for (const step of content.steps.filter((s) => s.include)) {
      await createJob(tx, who, { kind: step.kind, quality: step.quality, prompt: step.prompt, aspect: step.kind === "video" ? videoShape(step.aspect) : step.aspect, durationSec: step.durationSec, references: [], projectId, planId: locked.id, idempotencyKey: `plan:${locked.id}:${step.id}` });
    }
    await audit(tx, "plan.approved", who, locked.id, { credits: price.total });
    await track(tx, "plan_approved", who, { kind: locked.kind, credits: price.total });
    const [approved] = await tx.update(plans).set({ status: "approved", approvedAt: new Date(), projectId, updatedAt: new Date() }).where(eq(plans.id, locked.id)).returning();
    return approved;
  });
  return ok(c, await showPlan(db, row!, who));
});

planning.delete("/plans/:id", async (c) => {
  const { db, who } = c.var;
  const row = await ownPlan(db, who.workspaceId, idParam(c));
  if (row.status === "approved") throw new AppError("CONFLICT", "An approved plan cannot be deleted.");
  await db.delete(plans).where(and(eq(plans.id, row.id), stillDraft));
  return ok(c, { deleted: true });
});

/* ---------- Export ---------- */

/** A cell that spreadsheets will not run as a formula. */
const cell = (text: string) => `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;

export function campaignFiles(content: PlanContent): { "copy.md": string; "ads.csv": string } {
  const c = content.campaign;
  const copy = [
    `# ${content.title}`, content.summary, ...(c ? [
      "## Positioning", c.positioning, "## Audiences", ...c.audiences.map((a) => `- ${a.name}: ${a.insight}`),
      "## Ad copy", ...c.concepts.map((x) => `### ${x.name}\n\nHook: ${x.hook}\n\nHeadline: ${x.headline}\n\n${x.body}\n\nButton: ${x.cta}`),
      "## Video script", c.script, "## Product facts used", c.factsUsed.length > 0 ? c.factsUsed.map((f) => `- ${f}`).join("\n") : "None. Check every claim before you publish.",
    ] : []), "## Pieces", ...content.steps.filter((s) => s.include).map((s) => `### ${s.title}\n\n${s.kind}, ${s.aspect}\n\n${s.prompt}`),
  ].join("\n\n");
  const ads = [["Concept", "Hook", "Headline", "Body", "Button"], ...(c?.concepts ?? []).map((x) => [x.name, x.hook, x.headline, x.body, x.cta])].map((row) => row.map(cell).join(",")).join("\n");
  return { "copy.md": copy, "ads.csv": ads };
}

planning.get("/plans/:id/export", async (c) => {
  const { db, who } = c.var;
  const row = await ownPlan(db, who.workspaceId, idParam(c));
  await limit(db, `exports:${who.workspaceId}`, 20, HOUR);
  const content = contentOf(row);
  const made = await db.select({ title: assets.title, mime: assets.mime, bytes: assets.bytes, key: assets.storageKey, deletedAt: assets.deletedAt, jobKey: jobs.idempotencyKey }).from(assets).innerJoin(jobs, eq(jobs.id, assets.jobId)).where(eq(jobs.planId, row.id));
  const files = made.filter((f) => !f.deletedAt);
  if (files.reduce((sum, f) => sum + f.bytes, 0) > MAX_EXPORT) throw new AppError("INVALID", "This is too big for one download. Download the files one by one.");
  const text = campaignFiles(content);
  const entries: ZipEntry[] = [{ name: "copy.md", text: text["copy.md"] }, ...(content.campaign ? [{ name: "ads.csv", text: text["ads.csv"] }] : []), ...files.map((f, i) => {
    const step = content.steps.find((s) => f.jobKey === `plan:${row.id}:${s.id}`);
    return { name: `files/${String(i + 1).padStart(2, "0")} ${downloadName(step?.title ?? f.title, f.mime)}`, path: filePath(f.key) };
  })];
  await track(db, "plan_exported", who, { files: files.length });
  return new Response(zipStream(entries), { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`${downloadName(content.title, "").replace(/\.bin$/, "")}.zip`)}`, "Cache-Control": "private, no-store" } });
});

/* ---------- Brands ---------- */

const line = (max: number) => z.string().trim().max(max).default("");
const BrandFields = z.object({
  name: z.string().trim().min(1, "Give the brand a name").max(80), website: line(300), description: line(2000), tone: line(400), audience: line(400), visualStyle: line(400),
  colors: z.array(z.string().regex(/^#[0-9a-f]{6}$/i, "Colours look like #2563EB")).max(8).default([]),
  fonts: z.enum(["", ...FONT_IDS]).default(""), logoId: Id.nullable().default(null), rules: line(1000),
});

planning.get("/brands", async (c) => ok(c, await listBrands(c.var.db, c.var.who.workspaceId)));
const listBrands = (db: Db, workspaceId: string) => db.select({ id: brands.id, name: brands.name, website: brands.website, description: brands.description, tone: brands.tone, audience: brands.audience, visualStyle: brands.visualStyle, colors: brands.colors, fonts: brands.fonts, logoId: brands.logoId, rules: brands.rules }).from(brands).where(eq(brands.workspaceId, workspaceId)).orderBy(brands.createdAt);

async function assertLogo(db: Db, workspaceId: string, id: string | null): Promise<void> {
  if (!id) return;
  const [logo] = await db.select({ id: assets.id }).from(assets).where(and(eq(assets.id, id), eq(assets.workspaceId, workspaceId), eq(assets.kind, "image")));
  if (!logo) throw new AppError("NOT_FOUND", "That logo is missing");
}

planning.post("/brands", async (c) => {
  const { db, who } = c.var;
  const fields = await body(c, BrandFields);
  await assertLogo(db, who.workspaceId, fields.logoId);
  const max = PLANS[who.plan].brands;
  if ((await listBrands(db, who.workspaceId)).length >= max) throw new AppError("CONFLICT", `Your plan holds ${max} brand${max > 1 ? "s" : ""}.`);
  const [made] = await db.insert(brands).values({ ...fields, workspaceId: who.workspaceId }).returning();
  return ok(c, { id: made!.id }, 201);
});

planning.put("/brands/:id", async (c) => {
  const { db, who } = c.var;
  const fields = await body(c, BrandFields);
  await assertLogo(db, who.workspaceId, fields.logoId);
  const [saved] = await db.update(brands).set({ ...fields, updatedAt: new Date() }).where(and(eq(brands.id, idParam(c)), eq(brands.workspaceId, who.workspaceId))).returning();
  if (!saved) throw new AppError("NOT_FOUND", "Brand not found");
  return ok(c, { id: saved.id });
});

planning.delete("/brands/:id", async (c) => {
  const { db, who } = c.var;
  await db.delete(brands).where(and(eq(brands.id, idParam(c)), eq(brands.workspaceId, who.workspaceId)));
  return ok(c, { deleted: true });
});

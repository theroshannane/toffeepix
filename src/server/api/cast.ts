import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { VOICE_IDS } from "@/lib/sound";
import { cast, type Character } from "../characters";
import { schema, type Db } from "../db/client";
import { AppError } from "../errors";
import { audit, track } from "../ops";
import { body, Id, idParam, ok, type ApiEnv } from "./base";
import { listJobs } from "./work";

const { assets, characters, jobs } = schema;
const MAX_CHARACTERS = 60;

const Fields = z.object({
  name: z.string().trim().min(1, "Give them a name").max(60), identity: z.enum(["invented", "me", "agreed"]), consent: z.boolean().default(false),
  appearance: z.string().trim().max(1200).default(""), clothing: z.string().trim().max(400).default(""), manner: z.string().trim().max(400).default(""),
  voice: z.union([z.literal(""), z.enum(VOICE_IDS)]).default(""), references: z.array(Id).max(4).default([]),
});
type Fields = z.infer<typeof Fields>;

const show = (c: Character) => ({ id: c.id, name: c.name, identity: c.identity, consentAt: c.consentAt, appearance: c.appearance, clothing: c.clothing, manner: c.manner, voice: c.voice, references: c.references, updatedAt: c.updatedAt });

async function assertOwnPictures(db: Db, workspaceId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const found = await db.select({ id: assets.id }).from(assets).where(and(inArray(assets.id, ids), eq(assets.workspaceId, workspaceId), eq(assets.kind, "image"), isNull(assets.deletedAt)));
  if (found.length !== new Set(ids).size) throw new AppError("NOT_FOUND", "A picture is missing");
}

/** A real person's likeness is only kept with a recorded yes. */
function consentFor(fields: Fields, userId: string, before?: Character): Pick<Character, "consentAt" | "consentBy"> {
  if (fields.identity === "invented") return { consentAt: null, consentBy: null };
  if (before && before.identity === fields.identity && before.consentAt) return { consentAt: before.consentAt, consentBy: before.consentBy };
  if (!fields.consent) throw new AppError("INVALID", fields.identity === "me" ? "Confirm that this is you." : "Confirm that this person said yes.");
  return { consentAt: new Date(), consentBy: userId };
}

export const casting = new Hono<ApiEnv>();

casting.get("/characters", async (c) => {
  const { db, who } = c.var;
  const rows = await db.select({ id: characters.id }).from(characters).where(eq(characters.workspaceId, who.workspaceId)).orderBy(desc(characters.updatedAt)).limit(MAX_CHARACTERS);
  return ok(c, (await cast(db, who.workspaceId, rows.map((r) => r.id))).map(show));
});

casting.post("/characters", async (c) => {
  const { db, who } = c.var;
  const fields = await body(c, Fields);
  await assertOwnPictures(db, who.workspaceId, fields.references);
  const consent = consentFor(fields, who.userId);
  const have = await db.select({ id: characters.id }).from(characters).where(eq(characters.workspaceId, who.workspaceId));
  if (have.length >= MAX_CHARACTERS) throw new AppError("CONFLICT", `You can keep ${MAX_CHARACTERS} characters. Delete one first.`);
  const { consent: _, ...rest } = fields;
  const [made] = await db.insert(characters).values({ ...rest, ...consent, workspaceId: who.workspaceId }).returning();
  if (consent.consentAt) await audit(db, "character.consent", who, made!.id, { identity: fields.identity });
  await track(db, "character_created", who, { identity: fields.identity });
  return ok(c, { id: made!.id }, 201);
});

async function own(db: Db, workspaceId: string, id: string): Promise<Character> {
  return (await cast(db, workspaceId, [id]))[0]!;
}

casting.get("/characters/:id", async (c) => {
  const { db, who } = c.var;
  const person = await own(db, who.workspaceId, idParam(c));
  const work = await listJobs(db, and(eq(jobs.workspaceId, who.workspaceId), sql`${jobs.input}->'characterIds' @> ${JSON.stringify([person.id])}::jsonb`), 40);
  return ok(c, { ...show(person), jobs: work });
});

casting.put("/characters/:id", async (c) => {
  const { db, who } = c.var;
  const before = await own(db, who.workspaceId, idParam(c));
  const fields = await body(c, Fields);
  await assertOwnPictures(db, who.workspaceId, fields.references);
  const consent = consentFor(fields, who.userId, before);
  const { consent: _, ...rest } = fields;
  await db.update(characters).set({ ...rest, ...consent, updatedAt: new Date() }).where(eq(characters.id, before.id));
  if (consent.consentAt && consent.consentAt !== before.consentAt) await audit(db, "character.consent", who, before.id, { identity: fields.identity });
  return ok(c, { id: before.id });
});

casting.delete("/characters/:id", async (c) => {
  const { db, who } = c.var;
  const person = await own(db, who.workspaceId, idParam(c));
  await db.delete(characters).where(eq(characters.id, person.id));
  return ok(c, { deleted: true });
});

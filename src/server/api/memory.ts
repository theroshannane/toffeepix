import { and, count, eq, ne } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { ASPECTS } from "@/lib/models";
import { schema, type Db } from "../db/client";
import { audit } from "../ops";
import { body, Id, ok, type ApiEnv } from "./base";

const { agents, brands, characters, films, looks, products, projects, workspaceMembers, worlds } = schema;

export const memory = new Hono<ApiEnv>();

const counted = async (db: Db, table: typeof brands | typeof characters | typeof looks | typeof products | typeof films | typeof worlds, workspaceId: string) =>
  (await db.select({ n: count() }).from(table).where(eq(table.workspaceId, workspaceId)))[0]?.n ?? 0;

/** Everything the studio keeps about this workspace and this person, in one place. */
memory.get("/memory", async (c) => {
  const { db, who } = c.var;
  const [me] = await db.select({ prefs: workspaceMembers.prefs }).from(workspaceMembers).where(and(eq(workspaceMembers.workspaceId, who.workspaceId), eq(workspaceMembers.userId, who.userId)));
  const helpers = await db.select({ id: agents.id, name: agents.name, memory: agents.memory }).from(agents).where(and(eq(agents.workspaceId, who.workspaceId), ne(agents.memory, ""))).orderBy(agents.name);
  const briefs = await db.select({ id: projects.id, name: projects.name, brief: projects.brief, client: projects.client }).from(projects).where(and(eq(projects.workspaceId, who.workspaceId), ne(projects.brief, ""))).orderBy(projects.name).limit(50);
  const [brandN, characterN, lookN, productN, filmN, worldN] = await Promise.all([brands, characters, looks, products, films, worlds].map((t) => counted(db, t, who.workspaceId)));
  return ok(c, { prefs: me?.prefs ?? {}, agents: helpers, projects: briefs, counts: { brands: brandN, characters: characterN, looks: lookN, products: productN, films: filmN, worlds: worldN } });
});

const Prefs = z.object({ quality: z.enum(["economy", "standard", "premium"]).optional(), aspect: z.enum(ASPECTS).optional(), language: z.string().trim().max(40).optional(), lookId: Id.optional() });

memory.put("/memory/prefs", async (c) => {
  const { db, who } = c.var;
  const prefs = await body(c, Prefs);
  if (prefs.lookId) {
    const [look] = await db.select({ id: looks.id }).from(looks).where(and(eq(looks.id, prefs.lookId), eq(looks.workspaceId, who.workspaceId)));
    if (!look) delete prefs.lookId;
  }
  await db.update(workspaceMembers).set({ prefs }).where(and(eq(workspaceMembers.workspaceId, who.workspaceId), eq(workspaceMembers.userId, who.userId)));
  return ok(c, { prefs });
});

/** Forgets what agents were told to remember, and the person's own settings. Work is kept. */
memory.delete("/memory", async (c) => {
  const { db, who } = c.var;
  // Agents belong to everyone in the workspace, so only the people who run it may wipe theirs.
  if (who.role === "owner" || who.role === "admin") await db.update(agents).set({ memory: "" }).where(eq(agents.workspaceId, who.workspaceId));
  await db.update(workspaceMembers).set({ prefs: {} }).where(and(eq(workspaceMembers.workspaceId, who.workspaceId), eq(workspaceMembers.userId, who.userId)));
  await audit(db, "memory.cleared", who);
  return ok(c, { cleared: true });
});

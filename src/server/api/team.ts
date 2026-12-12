import { and, count, desc, eq, gt, isNull, ne, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { schema, type Db } from "../db/client";
import { env } from "../env";
import { AppError } from "../errors";
import { audit, limit } from "../ops";
import { SPACE_COOKIE, type Session } from "../session";
import { openInvite } from "../invites";
import { newToken } from "../tokens";
import { body, Id, idParam, ok, type ApiEnv, type Ctx } from "./base";

const { invites, users, workspaceMembers, workspaces } = schema;
const HOUR = 3600;
const MOST_MEMBERS = 50;
const MOST_INVITES = 50;
const MOST_SPACES = 20;
const YEAR = 365 * 24 * 3600;

export const team = new Hono<ApiEnv>();

const runs = (who: Session) => who.role === "owner" || who.role === "admin";
function assertRuns(who: Session): void { if (!runs(who)) throw new AppError("FORBIDDEN", "Only the owner or an admin can do that."); }

/** Remembers which workspace the person is in. */
function choose(c: Ctx, workspaceId: string): void {
  const secure = env.appUrl.startsWith("https:") ? "; Secure" : "";
  c.header("Set-Cookie", `${SPACE_COOKIE}=${workspaceId}; Path=/; Max-Age=${YEAR}; HttpOnly; SameSite=Lax${secure}`);
}

async function spacesOf(db: Db, userId: string) {
  return db.select({ id: workspaces.id, name: workspaces.name, role: workspaceMembers.role, isPersonal: sql<boolean>`${workspaces.personalOwnerId} = ${userId}` }).from(workspaceMembers).innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId)).where(eq(workspaceMembers.userId, userId)).orderBy(workspaceMembers.createdAt);
}

team.get("/team", async (c) => {
  const { db, who } = c.var;
  const [space] = await db.select().from(workspaces).where(eq(workspaces.id, who.workspaceId));
  const members = await db.select({ userId: users.id, name: users.name, email: users.email, role: workspaceMembers.role, joinedAt: workspaceMembers.createdAt }).from(workspaceMembers).innerJoin(users, eq(users.id, workspaceMembers.userId)).where(eq(workspaceMembers.workspaceId, who.workspaceId)).orderBy(workspaceMembers.createdAt);
  const open = runs(who) ? await db.select({ id: invites.id, role: invites.role, expiresAt: invites.expiresAt, createdAt: invites.createdAt }).from(invites).where(and(eq(invites.workspaceId, who.workspaceId), isNull(invites.usedAt), gt(invites.expiresAt, new Date()))).orderBy(desc(invites.createdAt)) : [];
  return ok(c, { workspace: { id: who.workspaceId, name: space?.name ?? "", isPersonal: space?.personalOwnerId === who.userId }, role: who.role, me: who.userId, members, invites: open, spaces: (await spacesOf(db, who.userId)).map((s) => ({ ...s, isCurrent: s.id === who.workspaceId })) });
});

team.patch("/team", async (c) => {
  const { db, who } = c.var;
  assertRuns(who);
  const { name } = await body(c, z.object({ name: z.string().trim().min(1, "Give it a name").max(80) }));
  await db.update(workspaces).set({ name }).where(eq(workspaces.id, who.workspaceId));
  return ok(c, { name });
});

/** A workspace for working with other people. It starts with no credits of its own. */
team.post("/teams", async (c) => {
  const { db, who } = c.var;
  const { name } = await body(c, z.object({ name: z.string().trim().min(1, "Give it a name").max(80) }));
  await limit(db, `teams:${who.userId}`, 10, 24 * HOUR);
  if ((await spacesOf(db, who.userId)).length >= MOST_SPACES) throw new AppError("CONFLICT", `You can be in ${MOST_SPACES} workspaces.`);
  const made = await db.transaction(async (tx) => {
    const [space] = await tx.insert(workspaces).values({ name }).returning();
    await tx.insert(workspaceMembers).values({ workspaceId: space!.id, userId: who.userId, role: "owner" });
    await audit(tx, "team.created", { workspaceId: space!.id, userId: who.userId });
    return space!;
  });
  choose(c, made.id);
  return ok(c, { id: made.id }, 201);
});

team.post("/team/switch", async (c) => {
  const { db, who } = c.var;
  const { workspaceId } = await body(c, z.object({ workspaceId: Id }));
  const [member] = await db.select().from(workspaceMembers).where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, who.userId)));
  if (!member) throw new AppError("NOT_FOUND", "Workspace not found");
  choose(c, workspaceId);
  return ok(c, { workspaceId });
});

team.post("/team/invites", async (c) => {
  const { db, who } = c.var;
  assertRuns(who);
  const { role, days } = await body(c, z.object({ role: z.enum(["admin", "member", "viewer"]), days: z.number().int().min(1).max(30).default(7) }));
  if (role === "admin" && who.role !== "owner") throw new AppError("FORBIDDEN", "Only the owner can invite admins.");
  await limit(db, `invites:${who.workspaceId}`, 40, 24 * HOUR);
  const [open] = await db.select({ n: count() }).from(invites).where(and(eq(invites.workspaceId, who.workspaceId), isNull(invites.usedAt), gt(invites.expiresAt, new Date())));
  if ((open?.n ?? 0) >= MOST_INVITES) throw new AppError("CONFLICT", "There are too many open invites. Cancel some first.");
  const { token, hash } = newToken();
  const [row] = await db.insert(invites).values({ workspaceId: who.workspaceId, role, tokenHash: hash, createdBy: who.userId, expiresAt: new Date(Date.now() + days * 24 * HOUR * 1000) }).returning();
  await audit(db, "team.invited", who, row!.id, { role });
  return ok(c, { id: row!.id, link: `${env.appUrl}/join/${token}`, expiresAt: row!.expiresAt }, 201);
});

team.delete("/team/invites/:id", async (c) => {
  const { db, who } = c.var;
  assertRuns(who);
  await db.delete(invites).where(and(eq(invites.id, idParam(c)), eq(invites.workspaceId, who.workspaceId)));
  return ok(c, { deleted: true });
});

async function memberOf(db: Db, workspaceId: string, userId: string) {
  const [row] = await db.select().from(workspaceMembers).where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)));
  if (!row) throw new AppError("NOT_FOUND", "Not in this workspace");
  return row;
}

team.patch("/team/members/:userId", async (c) => {
  const { db, who } = c.var;
  assertRuns(who);
  const userId = Id.parse(c.req.param("userId"));
  const { role } = await body(c, z.object({ role: z.enum(["admin", "member", "viewer"]) }));
  const member = await memberOf(db, who.workspaceId, userId);
  if (member.role === "owner") throw new AppError("FORBIDDEN", "The owner stays the owner.");
  if ((role === "admin" || member.role === "admin") && who.role !== "owner") throw new AppError("FORBIDDEN", "Only the owner can change admins.");
  await db.update(workspaceMembers).set({ role }).where(and(eq(workspaceMembers.workspaceId, who.workspaceId), eq(workspaceMembers.userId, userId)));
  await audit(db, "team.role", who, userId, { role });
  return ok(c, { role });
});

/** Takes someone out of the workspace. "me" leaves it. */
team.delete("/team/members/:userId", async (c) => {
  const { db, who } = c.var;
  const raw = c.req.param("userId");
  const userId = raw === "me" ? who.userId : Id.parse(raw);
  const member = await memberOf(db, who.workspaceId, userId);
  if (member.role === "owner") throw new AppError("FORBIDDEN", "The owner cannot leave. Delete the workspace's work or give it to someone else first.");
  if (userId !== who.userId) { assertRuns(who); if (member.role === "admin" && who.role !== "owner") throw new AppError("FORBIDDEN", "Only the owner can remove an admin."); }
  await db.delete(workspaceMembers).where(and(eq(workspaceMembers.workspaceId, who.workspaceId), eq(workspaceMembers.userId, userId)));
  await audit(db, "team.removed", who, userId);
  return ok(c, { removed: true });
});

team.post("/invites/:token/accept", async (c) => {
  const { db, who } = c.var;
  await limit(db, `accept:${who.userId}`, 20, HOUR);
  const found = await openInvite(db, c.req.param("token"));
  if (!found) throw new AppError("NOT_FOUND", "This invite has been used, cancelled or has run out.");
  const [members] = await db.select({ n: count() }).from(workspaceMembers).where(eq(workspaceMembers.workspaceId, found.invite.workspaceId));
  if ((members?.n ?? 0) >= MOST_MEMBERS) throw new AppError("CONFLICT", "That workspace is full.");
  await db.transaction(async (tx) => {
    // The invite is used up first, so the same link cannot let two people in.
    const [used] = await tx.update(invites).set({ usedAt: new Date(), usedBy: who.userId }).where(and(eq(invites.id, found.invite.id), isNull(invites.usedAt))).returning();
    if (!used) throw new AppError("CONFLICT", "This invite has just been used.");
    await tx.insert(workspaceMembers).values({ workspaceId: used.workspaceId, userId: who.userId, role: used.role }).onConflictDoNothing();
    await audit(tx, "team.joined", { workspaceId: used.workspaceId, userId: who.userId }, used.id);
  });
  choose(c, found.invite.workspaceId);
  return ok(c, { workspaceId: found.invite.workspaceId, name: found.space });
});

export const othersIn = (db: Db, workspaceId: string, userId: string) => db.select({ n: count() }).from(workspaceMembers).where(and(eq(workspaceMembers.workspaceId, workspaceId), ne(workspaceMembers.userId, userId)));

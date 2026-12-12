import { and, eq, gt, isNull } from "drizzle-orm";
import { schema, type Db } from "./db/client";
import { hashToken, looksLikeToken } from "./tokens";

const { invites, users, workspaces } = schema;

/** An invite to a workspace that can still be used, or null. */
export async function openInvite(db: Db, token: string) {
  if (!looksLikeToken(token)) return null;
  const [row] = await db.select({ invite: invites, space: workspaces.name, from: users.name }).from(invites).innerJoin(workspaces, eq(workspaces.id, invites.workspaceId)).leftJoin(users, eq(users.id, invites.createdBy))
    .where(and(eq(invites.tokenHash, hashToken(token)), isNull(invites.usedAt), gt(invites.expiresAt, new Date())));
  return row ?? null;
}

/** The invite token in a path such as /join/abc, if that is what it is. */
export const tokenInPath = (path: string | null | undefined): string | null => /^\/join\/([A-Za-z0-9_-]{20,80})$/.exec(path ?? "")?.[1] ?? null;

/** Only paths on this site, so a link cannot send someone elsewhere after they sign in. */
export const safeNext = (path: string | null | undefined): string => (path && /^\/(?!\/)[A-Za-z0-9/_-]*$/.test(path) ? path : "/home");

import { randomBytes } from "node:crypto";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import { schema, type Db } from "./db/client";
import { hashToken } from "./tokens";
import type { User } from "./session";

const { apiKeys, users } = schema;
const KEY = /^uci_(live|test)_[A-Za-z0-9_-]{32}$/;

/** A new developer key. Only its hash is kept; the person sees the key once. */
export function newApiKey(test: boolean): { key: string; hash: string; hint: string } {
  const key = `uci_${test ? "test" : "live"}_${randomBytes(24).toString("base64url")}`;
  return { key, hash: hashToken(key), hint: key.slice(-4) };
}

/** The key in an Authorization header, if there is one that looks right. */
export const keyIn = (header: string | undefined): string | null => {
  const given = /^Bearer\s+(\S+)$/.exec(header ?? "")?.[1] ?? null;
  return given && KEY.test(given) ? given : null;
};
/** Whether the request names a key at all, right or wrong. */
export const triesKey = (header: string | undefined): boolean => /^Bearer\s+uci_/.test(header ?? "");

export type ApiKey = typeof apiKeys.$inferSelect;

/** A key that still works, and whose it is. */
export async function openKey(db: Db, key: string): Promise<{ key: ApiKey; user: User } | null> {
  const [row] = await db.select({ key: apiKeys, user: { id: users.id, name: users.name, email: users.email } }).from(apiKeys).innerJoin(users, eq(users.id, apiKeys.userId))
    .where(and(eq(apiKeys.keyHash, hashToken(key)), isNull(apiKeys.revokedAt)));
  if (!row) return null;
  // Marked used at most once a minute, so a busy key does not write on every request.
  await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(and(eq(apiKeys.id, row.key.id), or(isNull(apiKeys.lastUsedAt), lt(apiKeys.lastUsedAt, new Date(Date.now() - 60_000)))));
  return row;
}

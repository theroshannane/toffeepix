import { createHash, randomBytes } from "node:crypto";

/** A secret for a link. Only its hash is stored, so a copy of the database cannot open anything. */
export function newToken(prefix = ""): { token: string; hash: string } {
  const token = `${prefix}${randomBytes(24).toString("base64url")}`;
  return { token, hash: hashToken(token) };
}
export const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");
export const looksLikeToken = (token: string): boolean => /^[A-Za-z0-9_-]{20,80}$/.test(token);

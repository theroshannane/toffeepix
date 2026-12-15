import { createPrivateKey, sign } from "node:crypto";
import { env } from "./env";

/** Apple accepts a client secret for at most six months. */
const LIFETIME_S = 180 * 86_400;
/** Made again once a day, so a long-running server never holds an old one. */
const RENEW_MS = 86_400_000;

export interface AppleKey { teamId: string; keyId: string; clientId: string; privateKey: string }

const base64url = (value: Buffer | string) => Buffer.from(value).toString("base64url");

/** The .p8 key as PEM, from the whole file (line breaks written as \n are fine) or from just its base64 body. */
export function applePem(raw: string): string {
  const text = raw.replace(/\\n/g, "\n").trim();
  if (text.includes("BEGIN PRIVATE KEY")) return `${text}\n`;
  const body = text.replace(/\s+/g, "");
  return `-----BEGIN PRIVATE KEY-----\n${(body.match(/.{1,64}/g) ?? []).join("\n")}\n-----END PRIVATE KEY-----\n`;
}

/** Apple's client secret is not a fixed string: it is an ES256 token signed with the key from Apple Developer. */
export function appleClientSecret(key: AppleKey, now = Date.now()): string {
  const iat = Math.floor(now / 1000);
  const header = base64url(JSON.stringify({ alg: "ES256", kid: key.keyId }));
  const claims = base64url(JSON.stringify({ iss: key.teamId, iat, exp: iat + LIFETIME_S, aud: "https://appleid.apple.com", sub: key.clientId }));
  const signature = sign("sha256", Buffer.from(`${header}.${claims}`), { key: createPrivateKey(applePem(key.privateKey)), dsaEncoding: "ieee-p1363" });
  return `${header}.${claims}.${base64url(signature)}`;
}

let made: { value: string; at: number; for: string } | undefined;

/** The secret for the key in the settings, reused for a day. */
export function currentAppleSecret(now = Date.now()): string {
  const key: AppleKey = { teamId: env.appleTeamId, keyId: env.appleKeyId, clientId: env.appleClientId, privateKey: env.applePrivateKey };
  const id = `${key.teamId}/${key.keyId}/${key.clientId}`;
  if (!made || made.for !== id || now - made.at > RENEW_MS) made = { value: appleClientSecret(key, now), at: now, for: id };
  return made.value;
}

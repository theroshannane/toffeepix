import { createHash, createPublicKey, verify, type KeyObject } from "node:crypto";

const JWKS = "https://rest.fal.ai/.well-known/jwks.json";
const KEYS_LIVE_MS = 60 * 60_000;
const LEEWAY_SEC = 300;
let cached: { keys: KeyObject[]; at: number } | undefined;

async function falKeys(): Promise<KeyObject[]> {
  if (cached && Date.now() - cached.at < KEYS_LIVE_MS) return cached.keys;
  const { keys } = (await (await fetch(JWKS, { signal: AbortSignal.timeout(10_000) })).json()) as { keys: { x: string }[] };
  cached = { keys: keys.map(({ x }) => createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x }, format: "jwk" })), at: Date.now() };
  return cached.keys;
}

export function isFromFal(headers: Headers, body: Buffer, keys: KeyObject[], now = Date.now() / 1000): boolean {
  const [id, user, time, signature] = ["request-id", "user-id", "timestamp", "signature"].map((name) => headers.get(`x-fal-webhook-${name}`));
  if (!id || !user || !time || !signature || !(Math.abs(now - Number(time)) <= LEEWAY_SEC)) return false;
  const message = Buffer.from([id, user, time, createHash("sha256").update(body).digest("hex")].join("\n"));
  return keys.some((key) => verify(null, message, key, Buffer.from(signature, "hex")));
}

export const verifyFalWebhook = async (headers: Headers, body: Buffer) => isFromFal(headers, body, await falKeys());

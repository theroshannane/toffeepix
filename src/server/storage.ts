import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, rename, rm, statfs, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq, isNull, sql } from "drizzle-orm";
import { schema, type Db, type Executor } from "./db/client";
import { env } from "./env";
import { AppError } from "./errors";

const GB = 1024 ** 3;
const KEY = /^[a-z0-9-]+\/[a-z0-9-]+\.[a-z0-9]+$/;

/** Where a stored file lives. Keys are made by us; anything else is refused. */
export function filePath(key: string): string {
  if (!KEY.test(key)) throw new AppError("NOT_FOUND", "File not found");
  return path.resolve(env.assetsDir, key);
}

export async function putFile(key: string, bytes: Uint8Array): Promise<void> {
  const target = filePath(key);
  await mkdir(path.dirname(target), { recursive: true });
  // Written aside, then moved, so nobody reads half a file.
  const draft = `${target}.${randomUUID()}`;
  await writeFile(draft, bytes);
  await rename(draft, target);
}

export async function removeFile(key: string): Promise<void> {
  await rm(filePath(key), { force: true });
}

export const THUMB_WIDTHS = [320, 640, 1200];
export const thumbKey = (key: string, width: number): string => key.replace(/\.[a-z0-9]+$/, `-w${width}.webp`);

/** Removes everything stored for one asset. */
export async function removeAssetFiles({ storageKey, posterKey }: { storageKey: string; posterKey: string | null }): Promise<void> {
  const keys = [storageKey, ...(posterKey ? [posterKey] : [])];
  await Promise.all(keys.flatMap((key) => [key, ...THUMB_WIDTHS.map((w) => thumbKey(key, w))]).map(removeFile));
}

async function storedBytes(db: Executor, workspaceId?: string): Promise<number> {
  const [row] = await db.select({ total: sql<string>`coalesce(sum(${schema.assets.bytes}), 0)` }).from(schema.assets)
    .where(workspaceId ? sql`${isNull(schema.assets.deletedAt)} and ${eq(schema.assets.workspaceId, workspaceId)}` : isNull(schema.assets.deletedAt));
  return Number(row?.total ?? 0);
}

/** This server is shared, so new work stops well before the disk fills. */
export async function assertRoom(db: Db, workspaceId: string, quotaMb: number): Promise<void> {
  await mkdir(env.assetsDir, { recursive: true });
  const disk = await statfs(env.assetsDir);
  const free = disk.bavail * disk.bsize;
  if (free < env.minFreeGb * GB || (await storedBytes(db)) > env.assetCapGb * GB) throw new AppError("STORAGE_FULL", "Storage is full right now. Nothing was charged. Try again later.");
  if ((await storedBytes(db, workspaceId)) > quotaMb * 1024 ** 2) throw new AppError("STORAGE_FULL", `Your ${quotaMb} MB of storage is full. Delete some files or move to a bigger plan.`);
}

const sign = (value: string) => createHmac("sha256", env.secret).update(value).digest("base64url");

/** A link a provider can use to fetch one file for a short time. */
export function signedAssetUrl(assetId: string, seconds = 3600): string {
  const expires = Math.floor(Date.now() / 1000) + seconds;
  return `${env.appUrl}/api/v1/shared/${assetId}?e=${expires}&s=${sign(`${assetId}.${expires}`)}`;
}

export function isSignatureValid(assetId: string, expires: string, signature: string): boolean {
  if (!/^\d+$/.test(expires) || Number(expires) < Date.now() / 1000) return false;
  const expected = Buffer.from(sign(`${assetId}.${expires}`));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

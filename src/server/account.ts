import { eq, inArray } from "drizzle-orm";
import { schema, type Db } from "./db/client";
import { limit } from "./ops";
import { env } from "./env";
import { isMailConnected, sendMail } from "./mail";
import { removeAssetFiles } from "./storage";

const RESETS_PER_HOUR = 3;

/** Emails a reset link. Never tells the caller whether it worked, so nobody learns which addresses have accounts. */
export async function emailResetLink(db: Db, email: string, token: string): Promise<void> {
  try {
    if (!isMailConnected()) throw new Error("Email is not connected");
    await limit(db, `reset:${email.toLowerCase()}`, RESETS_PER_HOUR, 3600);
    await sendMail({ to: email, kind: "reset", link: `${env.appUrl}/reset?token=${encodeURIComponent(token)}` });
  } catch (error) {
    console.error("reset email not sent", error instanceof Error ? error.message : error);
  }
}

type Files = { storageKey: string; posterKey: string | null }[];

/** Every stored file in the workspaces this person owns. */
export async function ownedFiles(db: Db, userId: string): Promise<Files> {
  const owned = db.select({ id: schema.workspaces.id }).from(schema.workspaces).where(eq(schema.workspaces.personalOwnerId, userId));
  return db.select({ storageKey: schema.assets.storageKey, posterKey: schema.assets.posterKey }).from(schema.assets).where(inArray(schema.assets.workspaceId, owned));
}

export async function removeFiles(files: Files): Promise<void> {
  for (const file of files) await removeAssetFiles(file);
}

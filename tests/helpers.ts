import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { grant } from "@/server/credits";
import { openPglite, schema, type Db } from "@/server/db/client";
import type { Actor } from "@/server/jobs";

export async function freshDb(): Promise<Db> {
  process.env.SANDBOX = "1";
  process.env.FAL_KEY = "";
  process.env.GEMINI_API_KEY = "";
  process.env.ASSETS_DIR = mkdtempSync(path.join(os.tmpdir(), "uci-test-"));
  return openPglite();
}

let people = 0;
export async function person(db: Db, credits = 100, plan: Actor["plan"] = "pro"): Promise<Actor & { email: string }> {
  const email = `person${++people}@example.test`;
  const [user] = await db.insert(schema.users).values({ name: "Person", email }).returning();
  const [workspace] = await db.insert(schema.workspaces).values({ name: "Workspace", personalOwnerId: user!.id, plan }).returning();
  await db.insert(schema.workspaceMembers).values({ workspaceId: workspace!.id, userId: user!.id, role: "owner" });
  if (credits > 0) await db.transaction((tx) => grant(tx, { workspaceId: workspace!.id, amount: credits, kind: "trial", grantKey: `test:${workspace!.id}` }));
  return { userId: user!.id, workspaceId: workspace!.id, plan, email };
}

/** The rule that must always hold: the ledger adds up to what is left in the lots. */
export async function ledgerGap(db: Db, workspaceId: string): Promise<number> {
  const lots = await db.select().from(schema.creditLots).where(eq(schema.creditLots.workspaceId, workspaceId));
  const entries = await db.select().from(schema.creditTransactions).where(eq(schema.creditTransactions.workspaceId, workspaceId));
  return lots.reduce((s, l) => s + l.remaining, 0) - entries.reduce((s, e) => s + e.amount, 0);
}

/** Makes every waiting job due now. */
export async function due(db: Db): Promise<void> {
  await db.update(schema.jobs).set({ nextRunAt: new Date(0), lockedUntil: null });
}

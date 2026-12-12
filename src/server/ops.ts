import { sql } from "drizzle-orm";
import { schema, type Db, type Executor } from "./db/client";
import { AppError } from "./errors";

/** Records something a person did, for product numbers. Never stores prompts or file contents. */
export async function track(db: Executor, name: string, who: { workspaceId?: string; userId?: string }, props: Record<string, unknown> = {}): Promise<void> {
  await db.insert(schema.usageEvents).values({ name, workspaceId: who.workspaceId, userId: who.userId, props });
}

export async function audit(db: Executor, action: string, who: { workspaceId?: string; userId?: string }, target = "", detail: Record<string, unknown> = {}): Promise<void> {
  await db.insert(schema.auditLogs).values({ action, workspaceId: who.workspaceId, userId: who.userId, target, detail });
}

/** Allows `max` calls per window, counted in the database so it holds across processes. */
export async function limit(db: Db, key: string, max: number, windowSec: number): Promise<void> {
  const windowStart = new Date(Math.floor(Date.now() / 1000 / windowSec) * windowSec * 1000);
  const [row] = await db.insert(schema.rateLimits).values({ key, windowStart, hits: 1 })
    .onConflictDoUpdate({ target: [schema.rateLimits.key, schema.rateLimits.windowStart], set: { hits: sql`${schema.rateLimits.hits} + 1` } })
    .returning({ hits: schema.rateLimits.hits });
  if ((row?.hits ?? 0) > max) throw new AppError("RATE_LIMITED", "That is a lot in a short time. Wait a little and try again.");
}

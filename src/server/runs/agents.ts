import { and, eq } from "drizzle-orm";
import { findBuiltIn } from "@/lib/agents";
import type { AgentDef } from "@/lib/workflow";
import { schema, type Executor } from "../db/client";
import { AppError } from "../errors";

const { agents } = schema;
const UUID = /^[0-9a-f-]{36}$/;

export const toDef = (row: typeof agents.$inferSelect): AgentDef => ({ id: row.id, name: row.name, purpose: row.purpose, instructions: row.instructions, tools: row.tools, budget: row.budget, asks: row.asks, memory: row.memory });

/** One of the agents everyone has, or one of the workspace's own. */
export async function agentDef(db: Executor, workspaceId: string, id: string): Promise<AgentDef> {
  const ready = findBuiltIn(id);
  if (ready) return ready;
  const [row] = UUID.test(id) ? await db.select().from(agents).where(and(eq(agents.id, id), eq(agents.workspaceId, workspaceId))) : [];
  if (!row) throw new AppError("NOT_FOUND", "That agent was deleted");
  return toDef(row);
}

import { and, eq, isNotNull, lte, sql } from "drizzle-orm";
import { nextTime, type Flow, type Schedule } from "@/lib/workflow";
import { schema, type Db } from "../db/client";
import { AppError } from "../errors";
import { advanceAgent } from "./agent";
import { advanceFlow } from "./flow";
import { inTestMode } from "../test-mode";
import { actorFor, change, claimRuns, contentOf, startRun, Stopped, type Run } from "./store";

const { workflows } = schema;
const MOST_DUE = 20;

/** Moves one claimed run along. Never throws: a run that goes wrong says so. */
export async function advanceRun(db: Db, run: Run): Promise<void> {
  try {
    const content = contentOf(run);
    await inTestMode(content.test === true, () => (content.type === "agent" ? advanceAgent(db, run) : advanceFlow(db, run)));
  } catch (error) {
    if (error instanceof Stopped) return;
    if (!(error instanceof AppError)) console.error("run failed", run.id, error);
    const note = error instanceof AppError ? error.message : "Something went wrong on our side.";
    await change(db, run.id, () => ({ status: "failed", note, finishedAt: new Date(), lockedUntil: null })).catch(() => undefined);
  }
}

/** Moves every run that is due, up to `max`. Returns how many. */
export async function advanceRuns(db: Db, max: number): Promise<number> {
  const due = await claimRuns(db, max);
  await Promise.all(due.map((run) => advanceRun(db, run)));
  return due.length;
}

/** Starts workflows whose time has come. One that was missed runs once, not once for every time missed. */
export async function startDue(db: Db, now = new Date()): Promise<number> {
  const due = await db.select({ id: workflows.id }).from(workflows).where(and(isNotNull(workflows.nextRunAt), lte(workflows.nextRunAt, now))).limit(MOST_DUE);
  let started = 0;
  for (const { id } of due) {
    const flow = await db.transaction(async (tx) => {
      const [row] = await tx.select().from(workflows).where(and(eq(workflows.id, id), lte(workflows.nextRunAt, now))).for("update", { skipLocked: true });
      const schedule = row?.schedule as unknown as (Schedule & { budget: number }) | null | undefined;
      if (!row || !schedule) return null;
      await tx.update(workflows).set({ nextRunAt: nextTime(schedule, now), updatedAt: sql`${workflows.updatedAt}` }).where(eq(workflows.id, id));
      return { row, schedule };
    });
    if (!flow) continue;
    const { row, schedule } = flow;
    try {
      const who = await actorFor(db, { workspaceId: row.workspaceId, userId: row.userId });
      await startRun(db, who, { title: row.name, workflowId: row.id, startedBy: "schedule", budget: schedule.budget, content: { type: "flow", steps: (row.content as unknown as Flow).steps, inputs: schedule.inputs, states: {}, messages: [] } });
      started++;
    } catch (error) {
      console.warn("a scheduled workflow could not start", row.id, error instanceof Error ? error.message : error);
    }
  }
  return started;
}

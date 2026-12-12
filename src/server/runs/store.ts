import { and, asc, count, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { PLANS, type PlanId } from "@/lib/plans";
import type { AgentRun, FlowRun, RunContent, StepState } from "@/lib/workflow";
import { schema, type Db, type Executor, type Tx } from "../db/client";
import { AppError } from "../errors";
import { cancelJob, type Actor } from "../jobs";
import { limit, track } from "../ops";
import { isTestMode } from "../test-mode";
import { emit } from "../hooks";
import type { EventName } from "@/lib/events";

const { jobs, runs, workspaces } = schema;
export type Run = typeof runs.$inferSelect;

const LEASE_MS = 10 * 60_000;
const HOUR = 3600;
const MOST_AT_ONCE = 20;
export const MOST_BUDGET = 2000;
const GOING = ["running", "waiting"] as const;
const ACTIVE = ["queued", "processing"] as const;

export const contentOf = (run: Pick<Run, "content">): RunContent => run.content as unknown as RunContent;
export const stored = (content: RunContent): Record<string, unknown> => content as unknown as Record<string, unknown>;

/** The run was stopped while it was being worked on. */
export class Stopped extends Error {}

/** Who a run acts for, with the plan the workspace has now. */
export async function actorFor(db: Executor, run: Pick<Run, "workspaceId" | "userId">): Promise<Actor> {
  const [space] = await db.select().from(workspaces).where(eq(workspaces.id, run.workspaceId));
  const userId = run.userId ?? space?.personalOwnerId;
  if (!space || !userId) throw new AppError("NOT_FOUND", "The person who started this is gone");
  const plan: PlanId = space.planEndsAt && space.planEndsAt > new Date() && Object.hasOwn(PLANS, space.plan) ? (space.plan as PlanId) : "free";
  return { workspaceId: run.workspaceId, userId, plan };
}

export interface NewRun { title: string; content: RunContent; budget: number; workflowId?: string | null; agentId?: string | null; parentId?: string | null; projectId?: string | null; startedBy: Run["startedBy"] }

export async function startRun(db: Db, who: Pick<Actor, "workspaceId" | "userId">, run: NewRun): Promise<Run> {
  await limit(db, `runs:${who.workspaceId}`, 120, HOUR);
  const [going] = await db.select({ n: count() }).from(runs).where(and(eq(runs.workspaceId, who.workspaceId), eq(runs.status, "running")));
  if ((going?.n ?? 0) >= MOST_AT_ONCE) throw new AppError("TOO_MANY_JOBS", `${MOST_AT_ONCE} are running already. Wait for one to finish.`);
  const content = isTestMode() ? { ...run.content, test: true } : run.content;
  const [row] = await db.insert(runs).values({ ...run, title: run.title.slice(0, 120), content: stored(content), budget: Math.min(MOST_BUDGET, Math.max(0, Math.round(run.budget))), workspaceId: who.workspaceId, userId: who.userId }).returning();
  await track(db, "run_started", who, { type: run.content.type, by: run.startedBy });
  return row!;
}

/** Takes runs that are due. Other workers skip the ones this one holds. */
export async function claimRuns(db: Db, max: number): Promise<Run[]> {
  const due = db.select({ id: runs.id }).from(runs)
    .where(and(eq(runs.status, "running"), sql`${runs.nextAt} <= now()`, or(isNull(runs.lockedUntil), lt(runs.lockedUntil, sql`now()`))))
    .orderBy(asc(runs.nextAt)).limit(max).for("update", { skipLocked: true });
  return db.update(runs).set({ lockedUntil: new Date(Date.now() + LEASE_MS) }).where(inArray(runs.id, due)).returning();
}

/** Changes a run that is still going, holding its row so an answer from a person and the worker cannot overwrite each other. */
const TOLD: Partial<Record<Run["status"], EventName>> = { waiting: "run.waiting", done: "run.done", failed: "run.failed" };

export async function change<T extends RunContent>(db: Db, id: string, fn: (content: T, run: Run) => Partial<Pick<Run, "status" | "note" | "budget" | "nextAt" | "lockedUntil" | "finishedAt">> & { content?: T }, from: readonly Run["status"][] = GOING): Promise<Run> {
  return db.transaction(async (tx: Tx) => {
    const [run] = await tx.select().from(runs).where(eq(runs.id, id)).for("update");
    if (!run || !from.includes(run.status)) throw new Stopped();
    const { content, ...rest } = fn(contentOf(run) as T, run);
    const [saved] = await tx.update(runs).set({ ...rest, ...(content ? { content: stored(content) } : {}) }).where(eq(runs.id, id)).returning();
    const told = TOLD[saved!.status];
    if (told && saved!.status !== run.status && !saved!.parentId) await emit(tx, saved!.workspaceId, told, { runId: saved!.id, title: saved!.title, workflowId: saved!.workflowId, agentId: saved!.agentId, status: saved!.status, note: saved!.note });
    return saved!;
  });
}

export const saveStep = (db: Db, id: string, stepId: string, state: StepState | null): Promise<Run> => change<FlowRun>(db, id, (content) => {
  const { [stepId]: _, ...others } = content.states;
  return { content: { ...content, states: state ? { ...others, [stepId]: state } : others } };
});
export const saveAgent = (db: Db, id: string, fn: (content: AgentRun) => AgentRun): Promise<Run> => change<AgentRun>(db, id, (content) => ({ content: fn(content) }));

/** Credits a run has spent or set aside. A helper run still going counts as everything it may spend. */
export async function committed(db: Executor, runId: string): Promise<number> {
  const [own] = await db.select({ n: sql<number>`coalesce(sum(case when ${inArray(jobs.status, [...ACTIVE])} then ${jobs.creditsReserved} else ${jobs.creditsCharged} end), 0)::int` }).from(jobs).where(eq(jobs.runId, runId));
  const children = await db.select({ id: runs.id, status: runs.status, budget: runs.budget }).from(runs).where(eq(runs.parentId, runId));
  let total = own?.n ?? 0;
  for (const child of children) total += (GOING as readonly string[]).includes(child.status) ? child.budget : await committed(db, child.id);
  return total;
}

/** Ends a run and calls off what it was making. */
export async function stopRun(db: Db, run: Run, note: string): Promise<void> {
  await db.update(runs).set({ status: "stopped", note, finishedAt: new Date(), lockedUntil: null }).where(and(eq(runs.id, run.id), inArray(runs.status, [...GOING])));
  const active = await db.select({ id: jobs.id }).from(jobs).where(and(eq(jobs.runId, run.id), inArray(jobs.status, [...ACTIVE])));
  // One that is too far along finishes and lands in the library.
  for (const job of active) await cancelJob(db, run.workspaceId, job.id).catch(() => undefined);
  const children = await db.select().from(runs).where(and(eq(runs.parentId, run.id), inArray(runs.status, [...GOING])));
  for (const child of children) await stopRun(db, child, "Stopped with the run that started it");
}

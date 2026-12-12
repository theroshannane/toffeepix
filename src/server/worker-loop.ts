import { and, eq, isNotNull, lt, sql } from "drizzle-orm";
import { describeNext } from "./brain";
import { expireLots } from "./credits";
import { schema, type Db } from "./db/client";
import { advance, claim } from "./jobs";
import { deliverHooks, pruneDeveloperLogs } from "./hooks";
import { advanceRuns, startDue } from "./runs";
import { removeAssetFiles } from "./storage";

const PARALLEL = Number(process.env.WORKER_PARALLEL ?? 4);
const IDLE_MS = 1_000;
const HOUSEKEEPING_MS = 60 * 60_000;
const KEEP_DELETED = "7 days";
const DESCRIBE_IDLE_MS = 5_000;
const DESCRIBE_PAUSE_MS = 5 * 60_000;
const RUNS_AT_ONCE = 4;
const RUNS_IDLE_MS = 1_500;
const SCHEDULE_MS = 20_000;
const HOOKS_IDLE_MS = 3_000;

/** Clears expired credits, old counters, and files deleted a week ago. */
export async function housekeeping(db: Db): Promise<void> {
  await expireLots(db);
  await db.delete(schema.rateLimits).where(lt(schema.rateLimits.windowStart, sql`now() - interval '2 days'`));
  const gone = await db.delete(schema.assets).where(and(isNotNull(schema.assets.deletedAt), lt(schema.assets.deletedAt, sql`now() - ${KEEP_DELETED}::interval`))).returning();
  // A painted mask is only needed until the edit is made.
  const helpers = await db.delete(schema.assets).where(and(eq(schema.assets.source, "helper"), lt(schema.assets.createdAt, sql`now() - interval '2 days'`))).returning();
  for (const asset of [...gone, ...helpers]) await removeAssetFiles(asset);
  await pruneDeveloperLogs(db);
}

/** Runs jobs until stopped. Waits for the ones in hand before ending. */
export function startWorker(db: Db): () => Promise<void> {
  const running = new Set<Promise<void>>();
  let stopping = false;
  let lastSweep = 0;

  const loop = (async () => {
    while (!stopping) {
      try {
        if (Date.now() - lastSweep > HOUSEKEEPING_MS) { lastSweep = Date.now(); await housekeeping(db); }
        const room = PARALLEL - running.size;
        const taken = room > 0 ? await claim(db, room) : [];
        for (const job of taken) {
          const task: Promise<void> = advance(db, job).catch((error) => console.error("worker error", job.id, error)).finally(() => running.delete(task));
          running.add(task);
        }
        if (taken.length === 0) await new Promise((resolve) => setTimeout(resolve, IDLE_MS));
      } catch (error) {
        console.error("worker loop error", error);
        await new Promise((resolve) => setTimeout(resolve, 5_000));
      }
    }
  })();

  // Describes new files for search, one at a time, out of the way of the jobs people are waiting for.
  let wake: () => void = () => undefined;
  const rest = (ms: number) => new Promise<void>((resolve) => { const timer = setTimeout(resolve, ms); wake = () => { clearTimeout(timer); resolve(); }; });
  const describing = (async () => {
    while (!stopping) {
      try {
        if (!(await describeNext(db))) await rest(DESCRIBE_IDLE_MS);
      } catch (error) {
        console.warn("describing paused", error instanceof Error ? error.message : error);
        if (!stopping) await rest(DESCRIBE_PAUSE_MS);
      }
    }
  })();

  // Workflows and agents, apart from the jobs they start.
  const automation = (async () => {
    let lastLook = 0;
    while (!stopping) {
      try {
        if (Date.now() - lastLook > SCHEDULE_MS) { lastLook = Date.now(); await startDue(db); }
        if ((await advanceRuns(db, RUNS_AT_ONCE)) === 0) await new Promise((resolve) => setTimeout(resolve, RUNS_IDLE_MS));
      } catch (error) {
        console.error("automation loop error", error);
        await new Promise((resolve) => setTimeout(resolve, 5_000));
      }
    }
  })();

  // Tells other apps what happened, apart from everything else so a slow address holds nothing up.
  const telling = (async () => {
    while (!stopping) {
      try {
        if ((await deliverHooks(db)) === 0) await new Promise((resolve) => setTimeout(resolve, HOOKS_IDLE_MS));
      } catch (error) {
        console.error("hook loop error", error);
        await new Promise((resolve) => setTimeout(resolve, 5_000));
      }
    }
  })();

  return async () => { stopping = true; wake(); await Promise.all([loop, describing, automation, telling]); await Promise.allSettled(running); };
}

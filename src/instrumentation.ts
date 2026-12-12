/** Local development uses an embedded database that only one process can open, so jobs run in the web process. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.DATABASE_URL || process.env.NEXT_PHASE === "phase-production-build") return;
  const [{ getDb }, { startWorker }] = await Promise.all([import("./server/db/client"), import("./server/worker-loop")]);
  startWorker(await getDb());
}

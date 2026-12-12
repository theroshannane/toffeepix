import { writeFileSync } from "node:fs";
import { getDb, migrate } from "./server/db/client";
import { startWorker } from "./server/worker-loop";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");

// The worker applies migrations; the web app waits for it to be healthy.
await migrate(url);
const stop = startWorker(await getDb());

// The container's health check looks at how old this file is.
const beat = (): void => writeFileSync(process.env.HEARTBEAT_FILE ?? "/tmp/uci-worker", "");
beat();
setInterval(beat, 10_000);
console.info("worker ready");

for (const signal of ["SIGTERM", "SIGINT"] as const) process.once(signal, () => void stop().then(() => process.exit(0)));

import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { PLANS } from "@/lib/plans";
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { balance } from "@/server/credits";
import { schema, type Db } from "@/server/db/client";
import { advance, cancelJob, claim, createJob, successRates, type Actor } from "@/server/jobs";
import { filePath } from "@/server/storage";
import { due, freshDb, ledgerGap, person } from "./helpers";

let db: Db;
let me: Actor;
let n = 0;
beforeAll(async () => { db = await freshDb(); });
beforeEach(async () => { await db.delete(schema.jobs); me = await person(db); });

const start = (over: Record<string, unknown> = {}, actor = me) => db.transaction((tx) => createJob(tx, actor, { kind: "image", quality: "economy", prompt: "a red bicycle", aspect: "1:1", durationSec: 0, references: [], idempotencyKey: `key-${++n}`, ...over }));
const read = async (id: string) => (await db.select().from(schema.jobs).where(eq(schema.jobs.id, id)))[0]!;
const step = async () => { await due(db); for (const job of await claim(db, 10)) await advance(db, job); };

describe("jobs", () => {
  test("an image is made, saved, checked and charged", async () => {
    const job = await start();
    await step();
    expect((await read(job.id)).status).toBe("processing");
    await step();
    const done = await read(job.id);
    expect(done).toMatchObject({ status: "completed", creditsCharged: job.creditsReserved });
    const [asset] = await db.select().from(schema.assets).where(eq(schema.assets.jobId, job.id));
    expect(asset).toMatchObject({ kind: "image", mime: "image/jpeg", width: 1024, height: 1024 });
    expect(existsSync(filePath(asset!.storageKey))).toBe(true);
    expect(await balance(db, me.workspaceId)).toBe(100 - job.creditsReserved);
    expect(await ledgerGap(db, me.workspaceId)).toBe(0);
  });

  test("a video gets a length and a cover", async () => {
    const job = await start({ kind: "video", aspect: "9:16", durationSec: 5 });
    await step(); await step();
    expect((await read(job.id)).status).toBe("completed");
    const [asset] = await db.select().from(schema.assets).where(eq(schema.assets.jobId, job.id));
    expect(asset!.durationMs).toBeGreaterThan(4500);
    expect(existsSync(filePath(asset!.posterKey!))).toBe(true);
  });

  test("a failed job costs nothing", async () => {
    const job = await start({ prompt: "[fail] please" });
    await step(); await step();
    expect(await read(job.id)).toMatchObject({ status: "failed", errorCode: "MODEL_FAILED", creditsCharged: 0 });
    expect(await balance(db, me.workspaceId)).toBe(100);
  });

  test("the same request sent twice makes one job", async () => {
    const [a, b] = [await start({ idempotencyKey: "same" }), await start({ idempotencyKey: "same" })];
    expect(a.id).toBe(b.id);
    expect(await balance(db, me.workspaceId)).toBe(100 - a.creditsReserved);
  });

  test("two workers never take the same job", async () => {
    await start();
    await due(db);
    expect(await claim(db, 10)).toHaveLength(1);
    expect(await claim(db, 10)).toHaveLength(0);
  });

  test("a waiting job can be cancelled, a finished one cannot", async () => {
    const waiting = await start();
    await cancelJob(db, me.workspaceId, waiting.id);
    await cancelJob(db, me.workspaceId, waiting.id);
    expect(await balance(db, me.workspaceId)).toBe(100);
    const finished = await start();
    await step(); await step();
    await expect(cancelJob(db, me.workspaceId, finished.id)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  test("a job a worker has just picked up cannot be cancelled underneath it", async () => {
    const job = await start();
    await due(db);
    await claim(db, 10);
    await expect(cancelJob(db, me.workspaceId, job.id)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  test("nobody can cancel someone else's job", async () => {
    const job = await start();
    const other = await person(db);
    await expect(cancelJob(db, other.workspaceId, job.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  test("a job stuck too long is stopped and refunded", async () => {
    const job = await start();
    await step();
    await db.update(schema.jobs).set({ startedAt: new Date(Date.now() - 60 * 60_000) }).where(eq(schema.jobs.id, job.id));
    await step();
    expect((await read(job.id)).errorCode).toBe("TIMEOUT");
    expect(await balance(db, me.workspaceId)).toBe(100);
  });

  test("a plan's limit on running jobs holds, and the refused job costs nothing", async () => {
    const free = await person(db, 100, "free");
    for (let i = 0; i < PLANS.free.maxActiveJobs; i++) await start({}, free);
    const before = await balance(db, free.workspaceId);
    await expect(start({}, free)).rejects.toMatchObject({ code: "TOO_MANY_JOBS" });
    expect(await balance(db, free.workspaceId)).toBe(before);
  });

  test("another workspace's project or image cannot be used", async () => {
    const other = await person(db);
    const [project] = await db.insert(schema.projects).values({ workspaceId: other.workspaceId, name: "Theirs" }).returning();
    await expect(start({ projectId: project!.id })).rejects.toMatchObject({ code: "NOT_FOUND" });
    const [asset] = await db.insert(schema.assets).values({ workspaceId: other.workspaceId, source: "upload", kind: "image", mime: "image/png", bytes: 1, storageKey: "x/y.png" }).returning();
    await expect(start({ references: [asset!.id] })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  test("a model that is not connected is refused", async () => {
    await expect(start({ modelId: "kling-v3-pro", kind: "video", aspect: "16:9" })).rejects.toMatchObject({ code: "NO_MODEL" });
  });

  test("success rates need a few jobs before they count", async () => {
    await start(); await step(); await step();
    expect(await successRates(db)).toEqual({});
  });
});

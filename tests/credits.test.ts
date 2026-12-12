import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, test } from "vitest";
import { balance, expireLots, grant } from "@/server/credits";
import { schema, type Db } from "@/server/db/client";
import { createJob, fail } from "@/server/jobs";
import { settle } from "@/server/credits";
import { freshDb, ledgerGap, person } from "./helpers";

let db: Db;
beforeAll(async () => { db = await freshDb(); });

const ask = (key: string) => ({ kind: "video" as const, quality: "economy" as const, prompt: "a boat", aspect: "16:9" as const, durationSec: 5, references: [], idempotencyKey: key });

describe("credits", () => {
  test("the same grant never lands twice", async () => {
    const me = await person(db, 0);
    const give = () => db.transaction((tx) => grant(tx, { workspaceId: me.workspaceId, amount: 50, kind: "purchased", grantKey: `pay:${me.workspaceId}` }));
    expect(await give()).toBe(true);
    expect(await give()).toBe(false);
    expect(await balance(db, me.workspaceId)).toBe(50);
  });

  test("credits that expire soonest are spent first", async () => {
    const me = await person(db, 0);
    await db.transaction((tx) => grant(tx, { workspaceId: me.workspaceId, amount: 50, kind: "purchased", grantKey: `a:${me.workspaceId}` }));
    await db.transaction((tx) => grant(tx, { workspaceId: me.workspaceId, amount: 50, kind: "subscription", grantKey: `b:${me.workspaceId}`, expiresInDays: 30 }));
    await db.transaction((tx) => createJob(tx, me, ask("first")));
    const lots = await db.select().from(schema.creditLots).where(eq(schema.creditLots.workspaceId, me.workspaceId));
    expect(lots.find((l) => l.kind === "purchased")!.remaining).toBe(50);
    expect(lots.find((l) => l.kind === "subscription")!.remaining).toBeLessThan(50);
  });

  test("a job that cannot be afforded leaves nothing behind", async () => {
    const me = await person(db, 1);
    await expect(db.transaction((tx) => createJob(tx, me, ask("poor")))).rejects.toMatchObject({ code: "INSUFFICIENT_CREDITS", detail: { available: 1 } });
    expect(await balance(db, me.workspaceId)).toBe(1);
    expect(await db.select().from(schema.jobs).where(eq(schema.jobs.workspaceId, me.workspaceId))).toHaveLength(0);
  });

  test("settling twice charges once, and the unused part comes back", async () => {
    const me = await person(db, 100);
    const job = await db.transaction((tx) => createJob(tx, me, ask("settle")));
    const held = job.creditsReserved;
    expect(await balance(db, me.workspaceId)).toBe(100 - held);
    expect(await db.transaction((tx) => settle(tx, me.workspaceId, job.id, held - 2, "x"))).toBe(held - 2);
    expect(await db.transaction((tx) => settle(tx, me.workspaceId, job.id, held, "x"))).toBe(0);
    expect(await balance(db, me.workspaceId)).toBe(100 - held + 2);
    expect(await ledgerGap(db, me.workspaceId)).toBe(0);
  });

  test("failing twice returns credits once", async () => {
    const me = await person(db, 100);
    const job = await db.transaction((tx) => createJob(tx, me, ask("fail")));
    await fail(db, job, "X", "broken");
    await fail(db, job, "X", "broken");
    expect(await balance(db, me.workspaceId)).toBe(100);
    expect(await ledgerGap(db, me.workspaceId)).toBe(0);
  });

  test("expired credits cannot be spent, and credits returned late stay usable", async () => {
    const me = await person(db, 0);
    await db.transaction((tx) => grant(tx, { workspaceId: me.workspaceId, amount: 20, kind: "subscription", grantKey: `c:${me.workspaceId}`, expiresInDays: 1 }));
    const job = await db.transaction((tx) => createJob(tx, me, ask("late")));
    await db.update(schema.creditLots).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(schema.creditLots.workspaceId, me.workspaceId));
    expect(await balance(db, me.workspaceId)).toBe(0);
    await expireLots(db);
    await fail(db, job, "X", "broken");
    expect(await balance(db, me.workspaceId)).toBe(job.creditsReserved);
    expect(await ledgerGap(db, me.workspaceId)).toBe(0);
  });
});

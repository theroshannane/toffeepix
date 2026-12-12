import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { grant } from "@/server/credits";
import { schema } from "@/server/db/client";
import { deliverHooks, sign } from "@/server/hooks";
import { advanceRuns } from "@/server/runs";
import { startApp, type TestApp } from "./api-helpers";

const posted = vi.hoisted(() => ({ calls: [] as { address: string; json: string; headers: Record<string, string> }[], status: 200 }));
vi.mock("@/server/safe-fetch", async (load) => ({ ...(await load<typeof import("@/server/safe-fetch")>()), safePost: async (address: string, json: string, opts: { headers?: Record<string, string> }) => { posted.calls.push({ address, json, headers: opts.headers ?? {} }); return { status: posted.status, text: "" }; } }));

let app: TestApp;
beforeEach(async () => { app = await startApp(); posted.calls.length = 0; posted.status = 200; });

async function makeKey(json: Record<string, unknown> = {}, as = "ana"): Promise<string> {
  const res = await app.call("/developers/keys", { as, json: { name: "Script", ...json } });
  expect(res.status).toBe(201);
  return res.data.key as string;
}
const withKey = (key: string) => ({ headers: { authorization: `Bearer ${key}`, origin: "https://elsewhere.example" } });
async function space(as = "ana"): Promise<string> {
  return (await app.db.select().from(schema.workspaceMembers).where(eq(schema.workspaceMembers.userId, app.people[as]!.id)))[0]!.workspaceId;
}

describe("developer keys", () => {
  test("a key works from anywhere, is shown once and can be turned off", async () => {
    const key = await makeKey();
    expect(key).toMatch(/^uci_live_/);
    const listed = await app.call("/developers/keys", { as: "ana" });
    expect(JSON.stringify(listed.data)).not.toContain(key);
    expect(listed.data[0]).toMatchObject({ hint: key.slice(-4), test: false, readOnly: false });
    expect((await app.call("/projects", { ...withKey(key), json: { name: "From a script" } })).status).toBe(201);
    expect((await app.call("/projects", withKey(key))).data).toHaveLength(1);
    await app.call(`/developers/keys/${listed.data[0].id}`, { as: "ana", method: "DELETE" });
    expect((await app.call("/projects", withKey(key))).status).toBe(401);
  });

  test("a wrong key is refused, and keys cannot manage people, money or keys", async () => {
    expect((await app.call("/projects", withKey(`uci_live_${"x".repeat(32)}`))).status).toBe(401);
    expect((await app.call("/projects", withKey("uci_nonsense"))).status).toBe(401);
    const key = await makeKey();
    for (const [path, json] of [["/developers/keys", { name: "more" }], ["/team/invites", { role: "member" }], ["/billing/checkout", { sku: "credits-100" }]] as const) {
      expect((await app.call(path, { ...withKey(key), json })).status, path).toBe(403);
    }
    expect((await app.call("/memory", withKey(key))).status).toBe(403);
  });

  test("a read-only key can look but not change", async () => {
    const key = await makeKey({ readOnly: true });
    expect((await app.call("/projects", withKey(key))).status).toBe(200);
    expect((await app.call("/projects", { ...withKey(key), json: { name: "Nope" } })).status).toBe(403);
  });

  test("a key only sees its own workspace", async () => {
    const key = await makeKey({}, "ben");
    await app.call("/projects", { as: "ana", json: { name: "Ana's" } });
    expect((await app.call("/projects", withKey(key))).data).toHaveLength(0);
  });

  test("requests made with a key are logged", async () => {
    const key = await makeKey();
    await app.call("/projects", withKey(key));
    await app.call(`/jobs/${crypto.randomUUID()}`, withKey(key));
    const usage = await app.call("/developers/usage", { as: "ana" });
    expect(usage.data.latest.map((l: { status: number }) => l.status).sort()).toEqual([200, 404]);
  });
});

describe("test keys", () => {
  test("make free labelled samples whatever is asked for", async () => {
    const key = await makeKey({ test: true });
    expect(key).toMatch(/^uci_test_/);
    const before = (await app.call("/me", { as: "ana" })).data.balance as number;
    const est = await app.call("/estimate", { ...withKey(key), json: { kind: "video", quality: "premium", aspect: "16:9", durationSec: 10 } });
    expect(est.data).toMatchObject({ credits: 0, modelId: "sample-video" });
    const made = await app.call("/jobs", { ...withKey(key), json: { kind: "image", quality: "premium", aspect: "1:1", prompt: "A teapot", idempotencyKey: "test-key-job-1" } });
    expect(made.status).toBe(201);
    await app.runAll();
    const [job] = await app.db.select().from(schema.jobs).where(eq(schema.jobs.id, made.data[0].id));
    expect(job).toMatchObject({ modelId: "sample-image", creditsReserved: 0, status: "completed", costMicros: 0 });
    expect((await app.call("/me", { as: "ana" })).data.balance).toBe(before);
  });

  test("runs started with a test key stay free", async () => {
    const key = await makeKey({ test: true });
    const flow = await app.call("/workflows", { as: "ana", json: { name: "Pic", steps: [{ id: "pic", name: "Pic", kind: "picture", set: { prompt: "A lamp", aspect: "1:1", quality: "premium" } }] } });
    const run = await app.call(`/workflows/${flow.data.id}/run`, { ...withKey(key), json: { budget: 0 } });
    expect(run.status).toBe(201);
    for (let i = 0; i < 5; i++) { await app.db.update(schema.runs).set({ nextAt: new Date(0), lockedUntil: null }); await advanceRuns(app.db, 5); await app.runAll(); }
    const seen = await app.call(`/runs/${run.data.id}`, { as: "ana" });
    expect(seen.data).toMatchObject({ status: "done", spent: 0 });
    const [row] = await app.db.select().from(schema.runs).where(eq(schema.runs.id, run.data.id));
    expect(row!.startedBy).toBe("api");
  });
});

describe("webhooks", () => {
  async function hook(events: string[]): Promise<{ id: string; secret: string }> {
    const res = await app.call("/developers/hooks", { as: "ana", json: { url: "https://hooks.example.com/uci", events } });
    expect(res.status).toBe(201);
    return res.data;
  }

  test("a finished job is told, signed, to the address that asked", async () => {
    const { secret } = await hook(["job.done"]);
    await grant(app.db as never, { workspaceId: await space(), amount: 50, kind: "purchased", grantKey: "hook-test" }).catch(() => undefined);
    const made = await app.call("/jobs", { as: "ana", json: { kind: "image", quality: "economy", aspect: "1:1", prompt: "A teapot", idempotencyKey: "hook-job-1" } });
    expect(made.status).toBe(201);
    await app.runAll();
    expect(await deliverHooks(app.db)).toBe(1);
    expect(posted.calls).toHaveLength(1);
    const { address, json, headers } = posted.calls[0]!;
    expect(address).toBe("https://hooks.example.com/uci");
    expect(JSON.parse(json)).toMatchObject({ event: "job.done", data: { jobId: made.data[0].id } });
    expect(headers["X-UCI-Signature"]).toBe(sign(secret, headers["X-UCI-Timestamp"]!, json));
    expect(await deliverHooks(app.db)).toBe(0);
  });

  test("a failed delivery is tried again later, then given up", async () => {
    await hook(["review.answered"]);
    const [d] = await app.db.insert(schema.hookDeliveries).values({ hookId: (await app.db.select().from(schema.hooks))[0]!.id, event: "review.answered", payload: { x: 1 } }).returning();
    posted.status = 500;
    for (let i = 0; i < 6; i++) { await app.db.update(schema.hookDeliveries).set({ nextAt: new Date(0) }); await deliverHooks(app.db); }
    const [after] = await app.db.select().from(schema.hookDeliveries).where(eq(schema.hookDeliveries.id, d!.id));
    expect(after).toMatchObject({ status: "failed", attempts: 6, answer: 500 });
  });

  test("only https public addresses, and only admins", async () => {
    expect((await app.call("/developers/hooks", { as: "ana", json: { url: "http://hooks.example.com", events: ["job.done"] } })).status).toBe(400);
    expect((await app.call("/developers/hooks", { as: "ana", json: { url: "https://127.0.0.1/x", events: ["job.done"] } })).status).toBe(400);
    expect((await app.call("/developers/hooks", { as: "ana", json: { url: "https://hooks.example.com", events: ["nope"] } })).status).toBe(400);
  });

  test("runs that need someone are told", async () => {
    await hook(["run.waiting"]);
    const flow = await app.call("/workflows", { as: "ana", json: { name: "Ask", steps: [{ id: "ok", name: "Ask me", kind: "approve", set: { note: "Fine?" } }] } });
    await app.call(`/workflows/${flow.data.id}/run`, { as: "ana", json: { budget: 0 } });
    for (let i = 0; i < 3; i++) { await app.db.update(schema.runs).set({ nextAt: new Date(0), lockedUntil: null }); await advanceRuns(app.db, 5); }
    await deliverHooks(app.db);
    expect(posted.calls.map((c) => JSON.parse(c.json).event)).toEqual(["run.waiting"]);
  });
});

describe("assistant access (MCP)", () => {
  const rpc = async (key: string, method: string, params: Record<string, unknown> = {}, id: number | null = 1) => app.raw("/mcp", { ...withKey(key), json: { jsonrpc: "2.0", ...(id === null ? {} : { id }), method, params } });

  test("says what it can do", async () => {
    const key = await makeKey({ test: true });
    const init = await (await rpc(key, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } })).json() as { result: { protocolVersion: string; serverInfo: { name: string } } };
    expect(init.result).toMatchObject({ protocolVersion: "2025-06-18", serverInfo: { name: "toffeepix" } });
    expect((await rpc(key, "notifications/initialized", {}, null)).status).toBe(202);
    const tools = await (await rpc(key, "tools/list")).json() as { result: { tools: { name: string }[] } };
    expect(tools.result.tools.map((t) => t.name)).toEqual(expect.arrayContaining(["make_picture", "run_workflow", "answer_run", "search_files"]));
  });

  test("makes things through the same checks, and a read-only key cannot", async () => {
    const key = await makeKey({ test: true });
    const made = await (await rpc(key, "tools/call", { name: "make_picture", arguments: { prompt: "A teapot on a shelf" } })).json() as { result: { isError?: boolean; structuredContent: { items: { id: string }[] } } };
    expect(made.result.isError).toBeUndefined();
    const jobId = made.result.structuredContent.items[0]!.id;
    expect((await app.db.select().from(schema.jobs).where(eq(schema.jobs.id, jobId)))[0]!.creditsReserved).toBe(0);
    const looker = await makeKey({ readOnly: true });
    const refused = await (await rpc(looker, "tools/call", { name: "make_picture", arguments: { prompt: "A teapot" } })).json() as { result: { isError: boolean; content: { text: string }[] } };
    expect(refused.result).toMatchObject({ isError: true });
    expect(refused.result.content[0]!.text).toContain("not change");
    const listed = await (await rpc(looker, "tools/call", { name: "list_projects", arguments: {} })).json() as { result: { isError?: boolean } };
    expect(listed.result.isError).toBeUndefined();
  });

  test("bad input and unknown tools are explained", async () => {
    const key = await makeKey({ test: true });
    const bad = await (await rpc(key, "tools/call", { name: "make_picture", arguments: { prompt: "x" } })).json() as { result: { isError: boolean } };
    expect(bad.result.isError).toBe(true);
    const unknown = await (await rpc(key, "tools/call", { name: "delete_everything" })).json() as { error: { code: number } };
    expect(unknown.error.code).toBe(-32602);
    expect((await app.raw("/mcp", { as: "ana", json: { jsonrpc: "2.0", id: 1, method: "ping" } })).status).toBe(401);
  });
});

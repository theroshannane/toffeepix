import { beforeEach, describe, expect, test } from "vitest";
import { PLANS } from "@/lib/plans";
import { startApp, type TestApp } from "./api-helpers";

let app: TestApp;
beforeEach(async () => { app = await startApp(); });

describe("a visitor without an account", () => {
  test("can look around and see prices", async () => {
    const me = await app.call("/me");
    expect(me.status).toBe(200);
    expect(me.data).toMatchObject({ guest: true, balance: PLANS.free.credits });
    const price = await app.call("/estimate", { json: { kind: "image", quality: "standard", aspect: "1:1" } });
    expect(price.status).toBe(200);
    expect(price.data.credits).toBeGreaterThan(0);
    expect(price.data.enough).toBe(true);
    expect((await app.call("/agents")).data.length).toBeGreaterThan(0);
    expect((await app.call("/projects")).data).toEqual([]);
    expect((await app.call("/templates")).status).toBe(200);
  });

  test("is asked to sign up before making or changing anything", async () => {
    const tries: [string, { method?: string; json?: unknown }][] = [
      ["/jobs", { json: { kind: "image", quality: "economy", aspect: "1:1", prompt: "A teapot", idempotencyKey: "guest-try-1" } }],
      ["/projects", { json: { name: "Mine" } }],
      ["/workflows", { json: { name: "Flow", steps: [] } }],
      ["/billing", {}], ["/developers/keys", {}], ["/team", {}], ["/memory", {}], ["/admin/report", {}],
      ["/mcp", { json: { jsonrpc: "2.0", id: 1, method: "ping" } }],
    ];
    for (const [path, opts] of tries) {
      const res = await app.call(path, opts);
      expect(res.status, path).toBe(401);
      expect(res.code, path).toBe("UNAUTHENTICATED");
    }
  });

  test("sees nobody else's work", async () => {
    await app.call("/projects", { as: "ana", json: { name: "Ana's launch" } });
    expect((await app.call("/projects")).data).toEqual([]);
    expect((await app.call("/assets?limit=10")).data.items ?? (await app.call("/assets?limit=10")).data).toHaveLength(0);
    expect((await app.call("/jobs?limit=10")).data).toHaveLength(0);
  });

  test("cannot be made to price things from another website", async () => {
    const res = await app.call("/estimate", { json: { kind: "image", quality: "standard", aspect: "1:1" }, headers: { origin: "https://elsewhere.example" } });
    expect(res.status).toBe(403);
  });
});

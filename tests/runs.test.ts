import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { findBuiltIn } from "@/lib/agents";
import type { Step } from "@/lib/workflow";
import { grant } from "@/server/credits";
import { schema } from "@/server/db/client";
import { advanceRuns, startDue } from "@/server/runs";
import { ledgerGap } from "./helpers";
import { picture, startApp, type TestApp } from "./api-helpers";

const post = vi.hoisted(() => ({ calls: [] as { address: string; json: string }[], status: 200 }));
vi.mock("@/server/safe-fetch", async (load) => ({ ...(await load<typeof import("@/server/safe-fetch")>()), safePost: async (address: string, json: string) => { post.calls.push({ address, json }); return { status: post.status, text: "thanks" }; } }));

let app: TestApp;
beforeEach(async () => { app = await startApp(); post.calls.length = 0; post.status = 200; });

interface RunView { status: string; note: string; spent: number; balance: number; budget: number; files: { id: string; kind: string }[]; content: { states: Record<string, { status: string; value?: { text?: string; files?: string[]; choice?: string }; ask?: { why: string; text: string; credits: number }; error?: string }>; turns: { tool: string; status: string; ask?: { why: string; credits: number } }[]; answer: string; results: string[] } }
const go = async (rounds = 6): Promise<void> => { for (let i = 0; i < rounds; i++) { await app.db.update(schema.runs).set({ nextAt: new Date(0), lockedUntil: null }); await advanceRuns(app.db, 20); await app.runAll(); } };
const see = async (id: string, as = "ana"): Promise<RunView> => (await app.call(`/runs/${id}`, { as })).data as RunView;
const make = async (steps: Step[], as = "ana"): Promise<string> => ((await app.call("/workflows", { as, json: { name: "Test", steps } })).data as { id: string }).id;
const start = async (id: string, json: Record<string, unknown> = {}, as = "ana") => app.call(`/workflows/${id}/run`, { as, json: { budget: 50, ...json } });
const begin = async (steps: Step[], json: Record<string, unknown> = {}): Promise<string> => ((await start(await make(steps), json)).data as { id: string }).id;
const space = async (as = "ana"): Promise<string> => (await app.db.select().from(schema.workspaceMembers).where(eq(schema.workspaceMembers.userId, app.people[as]!.id)))[0]!.workspaceId;

const text = (id = "idea"): Step => ({ id, name: "Idea", kind: "text-in", set: {} });
const pic = (id = "pic", set: Step["set"] = {}): Step => ({ id, name: "Picture", kind: "picture", set: { prompt: "A candle about {{idea}}", aspect: "1:1", quality: "economy", ...set } });

describe("running a workflow", () => {
  test("goes from words to a finished film, paying once for each thing", async () => {
    const id = await begin([text(), pic("one"), pic("two", { pictures: ["one"] }), { id: "line", name: "Voice", kind: "sound", set: { use: "voice", text: "Come and see. {{idea}}", voice: "Kore" } }, { id: "film", name: "Film", kind: "join", set: { clips: ["one", "two"], voice: "line", aspect: "9:16" } }, { id: "keep", name: "Save", kind: "save", set: { files: ["film"], approve: true } }], { inputs: { idea: { text: "Diwali" } } });
    await go(8);
    const run = await see(id);
    expect(run.note).toBe("");
    expect(run.status).toBe("done");
    expect(Object.values(run.content.states).every((s) => s.status === "done")).toBe(true);
    expect(run.files.some((f) => f.kind === "video")).toBe(true);
    expect(run.spent).toBeGreaterThan(0);
    expect(await ledgerGap(app.db, await space())).toBe(0);
    const [film] = await app.db.select().from(schema.assets).where(eq(schema.assets.id, run.content.states.film!.value!.files![0]!));
    expect(film!.approvedAt).not.toBeNull();
  }, 60_000);

  test("never spends past its limit without asking", async () => {
    const id = await begin([text(), pic()], { budget: 0, inputs: { idea: { text: "tea" } } });
    await go(2);
    const asked = await see(id);
    expect(asked).toMatchObject({ status: "waiting", spent: 0 });
    expect(asked.content.states.pic!.ask).toMatchObject({ why: "money", credits: expect.any(Number) });
    expect((await app.call(`/runs/${id}/answer`, { as: "ana", json: { step: "pic", yes: true } })).status).toBe(200);
    await go();
    const after = await see(id);
    expect(after.status).toBe("done");
    expect(after.spent).toBe(asked.content.states.pic!.ask!.credits);
  });

  test("saying no to the price ends it with nothing spent", async () => {
    const id = await begin([text(), pic()], { budget: 0, inputs: { idea: { text: "tea" } } });
    await go(2);
    await app.call(`/runs/${id}/answer`, { as: "ana", json: { step: "pic", yes: false } });
    await go(2);
    expect(await see(id)).toMatchObject({ status: "stopped", spent: 0 });
  });

  test("waits for a yes, and a no skips what follows", async () => {
    const steps: Step[] = [{ id: "ok", name: "Ask", kind: "approve", set: { note: "Send it?" } }, { id: "out", name: "Send", kind: "send", set: { address: "https://example.com/hook" } }];
    const [yes, no] = [await begin(steps), await begin(steps)];
    await go(2);
    expect((await see(yes)).status).toBe("waiting");
    expect(post.calls).toHaveLength(0);
    await app.call(`/runs/${yes}/answer`, { as: "ana", json: { step: "ok", yes: true } });
    await app.call(`/runs/${no}/answer`, { as: "ana", json: { step: "ok", yes: false } });
    await go(2);
    expect(await see(yes)).toMatchObject({ status: "done" });
    expect(await see(no)).toMatchObject({ status: "done", note: expect.stringContaining("no"), content: { states: { out: { status: "skipped" } } } });
    expect(post.calls).toHaveLength(1);
    expect((await app.call(`/runs/${yes}/answer`, { as: "ana", json: { step: "ok", yes: true } })).status).toBe(409);
  });

  test("what goes to another app has the words and links to the files", async () => {
    const up = (await app.upload("ana", await picture())).data as { id: string };
    const id = await begin([{ id: "photo", name: "Photo", kind: "file-in", set: { kind: "image" } }, { id: "out", name: "Send", kind: "send", set: { address: "https://example.com/hook", note: "Here", files: ["photo"] } }], { inputs: { photo: { files: [up.id] } } });
    await go(2);
    expect((await see(id)).status).toBe("done");
    expect(JSON.parse(post.calls[0]!.json)).toMatchObject({ run: id, words: "Here", files: [{ id: up.id, url: expect.stringContaining("/shared/") }] });
  });

  test("a step that goes wrong stops the run, and trying again keeps what worked", async () => {
    post.status = 400;
    const id = await begin([text(), pic(), { id: "out", name: "Send", kind: "send", set: { address: "https://example.com/hook" } }], { inputs: { idea: { text: "tea" } } });
    await go(5);
    const bad = await see(id);
    expect(bad).toMatchObject({ status: "failed", note: expect.stringContaining("error 400") });
    post.status = 200;
    await app.call(`/runs/${id}/retry`, { as: "ana", method: "POST" });
    await go(3);
    expect(await see(id)).toMatchObject({ status: "done", spent: bad.spent });
  });

  test("yes and no steps choose the way", async () => {
    const id = await begin([text(), { id: "is", name: "Is it tea", kind: "if", set: { value: "{{idea}}", test: "has", other: "tea" } }, { id: "a", name: "A", kind: "notify", set: { message: "It is {{idea}}" }, when: { step: "is", is: "yes" } }, { id: "b", name: "B", kind: "notify", set: { message: "It is not" }, when: { step: "is", is: "no" } }], { inputs: { idea: { text: "Green TEA" } } });
    await go(2);
    expect(await see(id)).toMatchObject({ status: "done", note: "It is Green TEA", content: { states: { b: { status: "skipped" } } } });
  });

  test("can be stopped, and what was not made yet is not paid for", async () => {
    const id = await begin([text(), pic()], { inputs: { idea: { text: "tea" } } });
    await app.db.update(schema.runs).set({ nextAt: new Date(0) });
    await advanceRuns(app.db, 5);
    await app.call(`/runs/${id}/stop`, { as: "ana", method: "POST" });
    await go(2);
    expect(await see(id)).toMatchObject({ status: "stopped", spent: 0 });
    expect(await ledgerGap(app.db, await space())).toBe(0);
  });

  test("asks for what it needs before it starts", async () => {
    const id = await make([text(), pic()]);
    expect(await start(id)).toMatchObject({ status: 400, error: expect.stringContaining("Idea") });
    expect(await start(await make([pic("x", { prompt: "" })]))).toMatchObject({ status: 400 });
    expect(await start(await make([{ id: "s", name: "Send", kind: "send", set: { address: "http://127.0.0.1/x" } }]))).toMatchObject({ status: 400 });
  });

  test("belongs to one workspace", async () => {
    const id = await make([text()]);
    const run = ((await start(id, { inputs: { idea: { text: "x" } } })).data as { id: string }).id;
    for (const [path, method] of [[`/workflows/${id}`, "GET"], [`/workflows/${id}`, "DELETE"], [`/runs/${run}`, "GET"], [`/runs/${run}/stop`, "POST"], [`/runs/${run}/retry`, "POST"]] as const) expect((await app.call(path, { as: "ben", method })).status).toBe(404);
    expect((await app.call(`/runs/${run}/answer`, { as: "ben", json: { step: "x", yes: true } })).status).toBe(404);
    const theirs = (await app.upload("ben", await picture())).data as { id: string };
    const flow = await make([{ id: "photo", name: "Photo", kind: "file-in", set: { kind: "image" } }]);
    expect((await start(flow, { inputs: { photo: { files: [theirs.id] } } })).status).toBe(400);
  });

  test("says what it would cost", async () => {
    const { data } = await app.call("/workflows/price", { as: "ana", json: { steps: [text(), pic(), { id: "a", name: "A", kind: "agent", set: { agent: "image", task: "x" } }] } });
    const price = data as { total: number; suggested: number; steps: Record<string, { credits: number }> };
    expect(price.steps.pic!.credits).toBeGreaterThan(0);
    expect(price.steps.a!.credits).toBe(findBuiltIn("image")!.budget);
    expect(price.suggested).toBeGreaterThanOrEqual(price.total);
  });
});

describe("schedules", () => {
  test("start by themselves, once, within their limit", async () => {
    const id = await make([text(), pic()]);
    const schedule = { every: "day", at: "09:00", weekday: 1, day: 1, zone: "Asia/Kolkata", inputs: { idea: { text: "tea" } }, budget: 20 };
    expect((await app.call(`/workflows/${id}`, { as: "ana", method: "PATCH", json: { schedule: { ...schedule, inputs: {} } } })).status).toBe(400);
    expect((await app.call(`/workflows/${id}`, { as: "ana", method: "PATCH", json: { schedule } })).status).toBe(200);
    expect(await startDue(app.db)).toBe(0);
    const later = new Date(Date.now() + 25 * 3600_000);
    expect(await startDue(app.db, later)).toBe(1);
    expect(await startDue(app.db, later)).toBe(0);
    const [run] = await app.db.select().from(schema.runs);
    expect(run).toMatchObject({ startedBy: "schedule", budget: 20, workflowId: id });
  });

  test("breaking a workflow takes it off its schedule", async () => {
    const id = await make([text()]);
    await app.call(`/workflows/${id}`, { as: "ana", method: "PATCH", json: { schedule: { every: "day", at: "09:00", weekday: 1, day: 1, zone: "UTC", inputs: { idea: { text: "a" } }, budget: 0 } } });
    expect(((await app.call(`/workflows/${id}`, { as: "ana", method: "PATCH", json: { steps: [pic("x", { prompt: "{{gone}}" })] } })).data as { nextRunAt: string | null }).nextRunAt).toBeNull();
  });
});

describe("agents", () => {
  const ask = async (agent: string, json: Record<string, unknown> = {}) => ((await app.call(`/agents/${agent}/run`, { as: "ana", json: { task: "A quiet candle", budget: 30, ...json } })).data as { id: string }).id;

  test("ask before they spend, then finish with what they made", async () => {
    const id = await ask("image");
    await go(2);
    const asked = await see(id);
    expect(asked).toMatchObject({ status: "waiting", spent: 0, content: { turns: [{ tool: "make_picture", status: "asking", ask: { why: "money" } }] } });
    await app.call(`/runs/${id}/answer`, { as: "ana", json: { yes: true } });
    await go(4);
    const run = await see(id);
    expect(run).toMatchObject({ status: "done", content: { answer: expect.stringContaining("Sample") } });
    expect(run.content.results).toHaveLength(1);
    expect(run.spent).toBeGreaterThan(0);
  });

  test("carry on without spending after a no", async () => {
    const id = await ask("image");
    await go(2);
    await app.call(`/runs/${id}/answer`, { as: "ana", json: { yes: false, text: "Too dear" } });
    await go(2);
    expect(await see(id)).toMatchObject({ status: "done", spent: 0, content: { turns: [{ status: "refused" }] } });
  });

  test("your own agent spends only within its limit, even when it need not ask", async () => {
    const mine = (await app.call("/agents", { as: "ana", json: { name: "Mine", instructions: "Make one good picture.", tools: ["make_picture"], budget: 0, asks: "never" } })).data as { id: string };
    const id = await ask(mine.id, { budget: 0 });
    await go(2);
    expect(await see(id)).toMatchObject({ status: "waiting", spent: 0 });
    const other = await ask(mine.id, { budget: 30 });
    await go(4);
    expect(await see(other)).toMatchObject({ status: "done" });
  });

  test("can only use the tools they were given", async () => {
    const id = await ask("image");
    const [row] = await app.db.select().from(schema.runs).where(eq(schema.runs.id, id));
    const content = row!.content as { agent: { tools: string[] } };
    await app.db.update(schema.runs).set({ content: { ...content, agent: { ...content.agent, tools: ["find_files"] }, turns: [{ at: "now", say: "x", tool: "make_picture", input: {}, status: "running", text: "", files: [], jobIds: [] }] } }).where(eq(schema.runs.id, id));
    await go(1);
    expect(await see(id)).toMatchObject({ spent: 0, content: { turns: [{ status: "failed" }] } });
  });

  test("work inside a workflow, and their spending counts", async () => {
    const id = await begin([{ id: "helper", name: "Helper", kind: "agent", set: { agent: "image", task: "A candle" } }, { id: "keep", name: "Save", kind: "save", set: { files: ["helper"] } }], { budget: 40 });
    await go(2);
    const parent = await app.call(`/runs/${id}`, { as: "ana" });
    const { children } = parent.data as { children: { id: string; status: string }[] };
    expect(children).toMatchObject([{ status: "waiting" }]);
    await app.call(`/runs/${children[0]!.id}/answer`, { as: "ana", json: { yes: true } });
    await go(5);
    const run = await see(id);
    expect(run.status).toBe("done");
    expect(run.spent).toBeGreaterThan(0);
    expect(run.content.states.keep!.value!.files).toHaveLength(1);
  });

  test("belong to one workspace", async () => {
    const mine = (await app.call("/agents", { as: "ana", json: { name: "Mine", instructions: "Make one good picture.", tools: [], budget: 0, asks: "always" } })).data as { id: string };
    expect((await app.call(`/agents/${mine.id}/run`, { as: "ben", json: { task: "Hello", budget: 0 } })).status).toBe(404);
    expect((await app.call(`/agents/${mine.id}`, { as: "ben", method: "PATCH", json: { name: "Stolen" } })).status).toBe(404);
    expect((await app.call(`/agents/${mine.id}`, { as: "ben", method: "DELETE" })).status).toBe(404);
  });

  test("a run out of credits asks, and goes on once there are more", async () => {
    const id = await begin([text(), pic("a", { quality: "premium" }), pic("b", { quality: "premium" }), pic("c", { quality: "premium" }), pic("d", { quality: "premium" })], { budget: 500, inputs: { idea: { text: "tea" } } });
    await go(4);
    const run = await see(id);
    if (run.status === "waiting") {
      const ws = await space();
      await app.db.transaction((tx) => grant(tx, { workspaceId: ws, amount: 500, kind: "purchased", grantKey: "more" }));
      for (const [step, s] of Object.entries(run.content.states)) if (s.status === "asking") await app.call(`/runs/${id}/answer`, { as: "ana", json: { step, yes: true } });
      await go(5);
    }
    expect((await see(id)).status).toBe("done");
  });
});

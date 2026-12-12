import { createHmac } from "node:crypto";
import { unzipSync, strFromU8 } from "fflate";
import sharp from "sharp";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createApi } from "@/server/api/app";
import { parseRange } from "@/server/api/files";
import { campaignFiles } from "@/server/api/planning";
import { schema, type Db } from "@/server/db/client";
import { advance, claim } from "@/server/jobs";
import { openSession, type User } from "@/server/session";
import { signedAssetUrl } from "@/server/storage";
import { due, freshDb, ledgerGap } from "./helpers";

const ORIGIN = "http://localhost:3040";
let db: Db;
let people: Record<string, User>;
let n = 0;

async function addUser(name: string): Promise<User> {
  const [row] = await db.insert(schema.users).values({ name, email: `${name}${++n}@example.test` }).returning();
  return { id: row!.id, name, email: row!.email };
}

const api = () => createApi({ db: async () => db, user: async (headers) => people[headers.get("x-test-user") ?? ""] ?? null });

interface Call { as?: string; method?: string; json?: unknown; form?: FormData; headers?: Record<string, string> }
async function raw(path: string, { as, method, json, form, headers }: Call = {}): Promise<Response> {
  return api().request(`/api/v1${path}`, {
    method: method ?? (json !== undefined || form ? "POST" : "GET"), body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
    headers: { origin: ORIGIN, ...(as ? { "x-test-user": as } : {}), ...(json !== undefined ? { "content-type": "application/json" } : {}), ...headers },
  });
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function call(path: string, opts: Call = {}): Promise<{ status: number; data: any; code?: string; error?: string }> {
  const res = await raw(path, opts);
  const parsed = await res.json() as { data?: unknown; code?: string; error?: string };
  return { status: res.status, data: parsed.data, code: parsed.code, error: parsed.error };
}

const runAll = async () => { for (let i = 0; i < 3; i++) { await due(db); for (const job of await claim(db, 20)) await advance(db, job); } };
const image = { kind: "image", quality: "economy", aspect: "1:1", prompt: "A quiet harbour at dawn" };
let key = 0;
const newKey = () => `test-key-${++key}`;

beforeEach(async () => {
  vi.unstubAllEnvs();
  db = await freshDb();
  vi.stubEnv("APP_URL", ORIGIN);
  people = { ana: await addUser("ana"), ben: await addUser("ben") };
});

describe("getting in", () => {
  test("a visitor may look, but money, admin and every change need a sign-in", async () => {
    for (const path of ["/billing", "/admin/report", "/team", "/memory", "/developers/keys"]) expect((await call(path)).status, path).toBe(401);
    expect((await call("/projects", { json: { name: "x" } })).status).toBe(401);
    for (const path of ["/me", "/projects", "/jobs", "/assets", "/plans", "/brands", "/usage", "/models"]) expect((await call(path)).status, path).toBe(200);
    expect((await call("/health")).data.ok).toBe(true);
  });

  test("a change sent from another website is refused", async () => {
    const res = await call("/projects", { as: "ana", json: { name: "x" }, headers: { origin: "https://evil.example" } });
    expect(res).toMatchObject({ status: 403, code: "FORBIDDEN" });
  });

  test("the first visit gives free credits once, even when two arrive together", async () => {
    await Promise.all([openSession(db, people.ana!), openSession(db, people.ana!)]);
    expect((await call("/me", { as: "ana" })).data).toMatchObject({ balance: 25, workspace: { plan: "free" } });
    expect(await db.select().from(schema.workspaces)).toHaveLength(1);
  });

  test("a plan that has ended falls back to Free", async () => {
    const who = await openSession(db, people.ana!);
    await db.update(schema.workspaces).set({ plan: "pro", planEndsAt: new Date(Date.now() - 1000) });
    expect((await openSession(db, people.ana!)).plan).toBe("free");
    await db.update(schema.workspaces).set({ planEndsAt: new Date(Date.now() + 60_000) }).where(eq(schema.workspaces.id, who.workspaceId));
    expect((await openSession(db, people.ana!)).plan).toBe("pro");
  });

  test("owner numbers are for owners", async () => {
    expect((await call("/admin/report", { as: "ana" })).status).toBe(404);
    vi.stubEnv("ADMIN_EMAILS", people.ana!.email);
    expect((await call("/admin/report", { as: "ana" })).data).toMatchObject({ people: 2 });
    expect((await call("/internal/report")).status).toBe(404);
    vi.stubEnv("REPORT_TOKEN", "secret-token");
    expect((await call("/internal/report", { headers: { authorization: "Bearer wrong" } })).status).toBe(404);
    expect((await call("/internal/report", { headers: { authorization: "Bearer secret-token" } })).status).toBe(200);
  });
});

describe("making things", () => {
  test("estimate, make, see, download, approve, reuse", async () => {
    const project = (await call("/projects", { as: "ana", json: { name: "Harbour" } })).data.id;
    expect((await call("/estimate", { as: "ana", json: { ...image, count: 2 } })).data).toMatchObject({ total: 2, balance: 25, enough: true });
    const made = await call("/jobs", { as: "ana", json: { ...image, count: 2, projectId: project, idempotencyKey: newKey() } });
    expect(made.status).toBe(201);
    expect(made.data).toHaveLength(2);
    await runAll();
    const done = (await call("/jobs", { as: "ana" })).data;
    expect(done.map((j: { status: string }) => j.status)).toEqual(["completed", "completed"]);
    const asset = done[0].asset;
    const file = await raw(`/assets/${asset.id}/file?download=1`, { as: "ana" });
    expect(file.headers.get("content-disposition")).toContain("attachment");
    expect((await sharp(Buffer.from(await file.arrayBuffer())).metadata()).width).toBeGreaterThan(500);
    expect((await raw(`/assets/${asset.id}/file?w=320`, { as: "ana" })).headers.get("content-type")).toBe("image/webp");
    expect((await call(`/assets/${asset.id}`, { as: "ana", method: "PATCH", json: { approved: true } })).data.approved).toBe(true);
    const reused = await call("/jobs", { as: "ana", json: { ...image, references: [asset.id], idempotencyKey: newKey() } });
    expect(reused.data[0].references).toEqual([asset.id]);
    expect((await call("/projects", { as: "ana" })).data[0]).toMatchObject({ name: "Harbour", count: 2 });
  });

  test("pressing the button twice makes one job and charges once", async () => {
    const idempotencyKey = newKey();
    const [a, b] = [await call("/jobs", { as: "ana", json: { ...image, idempotencyKey } }), await call("/jobs", { as: "ana", json: { ...image, idempotencyKey } })];
    expect(a.data[0].id).toBe(b.data[0].id);
    expect((await call("/me", { as: "ana" })).data.balance).toBe(24);
  });

  test("a set that cannot all be paid for makes nothing", async () => {
    await call("/me", { as: "ana" });
    await db.update(schema.creditLots).set({ remaining: 2 });
    await db.insert(schema.creditTransactions).values({ workspaceId: (await openSession(db, people.ana!)).workspaceId, type: "expire", amount: -23 });
    const res = await call("/jobs", { as: "ana", json: { ...image, count: 4, idempotencyKey: newKey() } });
    expect(res).toMatchObject({ status: 402, code: "INSUFFICIENT_CREDITS" });
    expect((await call("/jobs", { as: "ana" })).data).toHaveLength(0);
    expect((await call("/me", { as: "ana" })).data.balance).toBe(2);
  });

  test("a failed job says why and gives the credits back", async () => {
    await call("/jobs", { as: "ana", json: { ...image, prompt: "a test that breaks [fail]", idempotencyKey: newKey() } });
    await runAll();
    const [job] = (await call("/jobs", { as: "ana" })).data;
    expect(job).toMatchObject({ status: "failed", creditsCharged: 0 });
    expect(job.error).toBeTruthy();
    expect((await call("/me", { as: "ana" })).data.balance).toBe(25);
    const events = (await call(`/jobs/${job.id}`, { as: "ana" })).data.events;
    expect(events.at(-1).step).toContain("credits returned");
  });

  test("bad requests are explained, not crashed on", async () => {
    expect(await call("/jobs", { as: "ana", json: { ...image, prompt: "", idempotencyKey: newKey() } })).toMatchObject({ status: 400 });
    expect(await call("/jobs", { as: "ana", json: { ...image, count: 99, idempotencyKey: newKey() } })).toMatchObject({ status: 400 });
    expect(await call("/jobs", { as: "ana", json: { ...image, modelId: "constructor", idempotencyKey: newKey() } })).toMatchObject({ status: 400 });
    expect(await call("/jobs/not-an-id", { as: "ana" })).toMatchObject({ status: 404 });
    expect((await raw("/jobs", { as: "ana", method: "POST", headers: { "content-type": "application/json" } })).status).toBe(400);
  });

  test("uploads are judged by their contents", async () => {
    const upload = async (bytes: Buffer, name: string, type: string) => {
      const form = new FormData();
      form.set("file", new File([new Uint8Array(bytes)], name, { type }));
      return call("/assets", { as: "ana", form });
    };
    const png = await sharp({ create: { width: 400, height: 300, channels: 3, background: "#2563eb" } }).composite([{ input: Buffer.from('<svg width="200" height="200"><circle cx="100" cy="100" r="90" fill="white"/></svg>') }]).png().toBuffer();
    expect(await upload(png, "logo.png", "image/png")).toMatchObject({ status: 201, data: { width: 400, title: "logo" } });
    expect(await upload(Buffer.from("<script>alert(1)</script>"), "fake.png", "image/png")).toMatchObject({ status: 400 });
    expect(await upload(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><script>1</script></svg>'), "x.svg", "image/svg+xml")).toMatchObject({ status: 400 });
  });
});

describe("one customer cannot reach another's work", () => {
  test("not their projects, files, jobs, plans or brands", async () => {
    const project = (await call("/projects", { as: "ana", json: { name: "Secret" } })).data.id;
    const plan = (await call("/plans", { as: "ana", json: { kind: "copilot", request: "Posters for a tea shop" } })).data.id;
    const brand = (await call("/brands", { as: "ana", json: { name: "Tea" } })).data.id;
    await call("/jobs", { as: "ana", json: { ...image, idempotencyKey: newKey() } });
    await runAll();
    const [job] = (await call("/jobs", { as: "ana" })).data;
    const tries: [string, Call][] = [
      [`/projects/${project}`, {}], [`/projects/${project}`, { method: "PATCH", json: { name: "Mine now" } }],
      [`/jobs/${job.id}`, {}], [`/jobs/${job.id}/cancel`, { method: "POST" }],
      [`/assets/${job.asset.id}/file`, {}], [`/assets/${job.asset.id}/file?w=320`, {}], [`/assets/${job.asset.id}`, { method: "PATCH", json: { title: "Mine" } }], [`/assets/${job.asset.id}`, { method: "DELETE" }],
      [`/plans/${plan}`, {}], [`/plans/${plan}`, { method: "PATCH", json: { title: "Mine" } }], [`/plans/${plan}/revise`, { json: { instruction: "make it blue" } }], [`/plans/${plan}/approve`, { json: { total: 999 } }], [`/plans/${plan}/export`, {}], [`/plans/${plan}`, { method: "DELETE" }],
      [`/brands/${brand}`, { method: "PUT", json: { name: "Mine" } }],
      ["/jobs", { json: { ...image, projectId: project, idempotencyKey: newKey() } }], ["/jobs", { json: { ...image, references: [job.asset.id], idempotencyKey: newKey() } }],
      ["/plans", { json: { kind: "copilot", request: "Use that brand", brandId: brand } }], ["/plans", { json: { kind: "copilot", request: "Use that project", projectId: project } }],
    ];
    for (const [path, opts] of tries) expect((await call(path, { ...opts, as: "ben" })).status, `${opts.method ?? ""} ${path}`).toBe(404);
    await call(`/brands/${brand}`, { as: "ben", method: "DELETE" });
    expect((await call("/brands", { as: "ana" })).data).toHaveLength(1);
    for (const list of ["/projects", "/jobs", "/assets", "/plans", "/brands"]) expect((await call(list, { as: "ben" })).data, list).toEqual([]);
    expect((await call(`/jobs?projectId=${project}`, { as: "ben" })).data).toEqual([]);
  });

  test("a shared link works only with its own signature", async () => {
    await call("/jobs", { as: "ana", json: { ...image, idempotencyKey: newKey() } });
    await call("/jobs", { as: "ana", json: { ...image, idempotencyKey: newKey() } });
    await runAll();
    const [a, b] = (await call("/assets", { as: "ana" })).data;
    const link = signedAssetUrl(a.id).replace(`${ORIGIN}/api/v1`, "");
    expect((await raw(link)).status).toBe(200);
    expect((await raw(link.replace(a.id, b.id))).status).toBe(404);
    expect((await raw(signedAssetUrl(a.id, -5).replace(`${ORIGIN}/api/v1`, ""))).status).toBe(404);
  });

  test("a deleted file is gone at once", async () => {
    await call("/jobs", { as: "ana", json: { ...image, idempotencyKey: newKey() } });
    await runAll();
    const [a] = (await call("/assets", { as: "ana" })).data;
    const link = signedAssetUrl(a.id).replace(`${ORIGIN}/api/v1`, "");
    await call(`/assets/${a.id}`, { as: "ana", method: "DELETE" });
    expect((await raw(`/assets/${a.id}/file`, { as: "ana" })).status).toBe(404);
    expect((await raw(link)).status).toBe(404);
    expect((await call("/jobs", { as: "ana" })).data[0].asset).toBeNull();
  });
});

describe("Copilot and campaigns", () => {
  test("nothing is spent until approval, and approving twice spends once", async () => {
    const id = (await call("/plans", { as: "ana", json: { kind: "copilot", request: "Posters for a tea shop" } })).data.id;
    const plan = (await call(`/plans/${id}`, { as: "ana" })).data;
    expect(plan).toMatchObject({ status: "draft", sample: true, balance: 25, jobs: [] });
    const total = plan.quote.total;
    const first = await call(`/plans/${id}/approve`, { as: "ana", json: { total } });
    const second = await call(`/plans/${id}/approve`, { as: "ana", json: { total } });
    expect(first.data.jobs).toHaveLength(plan.content.steps.length);
    expect(second.data.jobs.map((j: { id: string }) => j.id).sort()).toEqual(first.data.jobs.map((j: { id: string }) => j.id).sort());
    expect((await call("/me", { as: "ana" })).data.balance).toBe(25 - total);
    expect(await ledgerGap(db, (await openSession(db, people.ana!)).workspaceId)).toBe(0);
    expect((await call("/projects", { as: "ana" })).data).toHaveLength(1);
  });

  test("a price above the one approved is not charged", async () => {
    const id = (await call("/plans", { as: "ana", json: { kind: "copilot", request: "Posters for a tea shop" } })).data.id;
    expect(await call(`/plans/${id}/approve`, { as: "ana", json: { total: 0 } })).toMatchObject({ status: 409, code: "CONFLICT" });
    expect((await call("/me", { as: "ana" })).data.balance).toBe(25);
  });

  test("a plan that cannot be paid for makes nothing at all", async () => {
    const id = (await call("/plans", { as: "ana", json: { kind: "copilot", request: "A short video of a tea shop" } })).data.id;
    await db.update(schema.creditLots).set({ remaining: 1 });
    const { quote } = (await call(`/plans/${id}`, { as: "ana" })).data;
    expect(await call(`/plans/${id}/approve`, { as: "ana", json: { total: quote.total } })).toMatchObject({ status: 402 });
    expect((await call("/projects", { as: "ana" })).data).toEqual([]);
    expect((await call(`/plans/${id}`, { as: "ana" })).data.status).toBe("draft");
  });

  test("pieces can be edited and left out, and the price follows", async () => {
    const id = (await call("/plans", { as: "ana", json: { kind: "copilot", request: "Posters for a tea shop" } })).data.id;
    const { content, quote } = (await call(`/plans/${id}`, { as: "ana" })).data;
    const steps = content.steps.map((s: object, i: number) => ({ ...s, include: i === 0 }));
    const changed = (await call(`/plans/${id}`, { as: "ana", method: "PATCH", json: { steps } })).data;
    expect(changed.quote.total).toBeLessThan(quote.total);
    await call(`/plans/${id}/approve`, { as: "ana", json: { total: changed.quote.total } });
    expect((await call(`/plans/${id}`, { as: "ana" })).data.jobs).toHaveLength(1);
    expect((await call(`/plans/${id}`, { as: "ana", method: "PATCH", json: { title: "Late change" } })).status).toBe(409);
    expect((await call(`/plans/${id}/revise`, { as: "ana", json: { instruction: "make it blue" } })).status).toBe(409);
  });

  test("a campaign can be downloaded with its copy and files", async () => {
    const id = (await call("/plans", { as: "ana", json: { kind: "campaign", brief: "Handmade tea for offices", quality: "economy" } })).data.id;
    const plan = (await call(`/plans/${id}`, { as: "ana" })).data;
    expect(plan.content.campaign.concepts).toHaveLength(3);
    await call(`/plans/${id}/approve`, { as: "ana", json: { total: plan.quote.total } });
    await runAll();
    const zip = unzipSync(new Uint8Array(await (await raw(`/plans/${id}/export`, { as: "ana" })).arrayBuffer()));
    expect(Object.keys(zip)).toContain("copy.md");
    expect(strFromU8(zip["ads.csv"]!)).toContain("Headline");
    expect(Object.keys(zip).filter((f) => f.startsWith("files/"))).toHaveLength(plan.content.steps.length);
  });

  test("a website on a private network is never read", async () => {
    const res = await call("/plans", { as: "ana", json: { kind: "campaign", brief: "Handmade tea for offices", website: "http://169.254.169.254/latest" } });
    expect((await call(`/plans/${res.data.id}`, { as: "ana" })).data.content.notes[0]).toContain("could not read");
  });

  test("copy cannot run as a spreadsheet formula", () => {
    const { "ads.csv": csv } = campaignFiles({ title: "t", summary: "", objective: "", audience: "", style: "", questions: [], steps: [], campaign: { positioning: "", audiences: [], script: "", factsUsed: [], concepts: [{ name: "=HYPERLINK(1)", hook: 'say "hi"', headline: "-1", body: "ok", cta: "@x" }] } });
    expect(csv).toContain(`"'=HYPERLINK(1)"`);
    expect(csv).toContain(`"say ""hi"""`);
    expect(csv).toContain(`"'@x"`);
  });
});

describe("paying", () => {
  const secret = "rzp-test-secret";
  const answer = (value: unknown) => new Response(JSON.stringify(value), { status: 200 });
  const sign = (text: string, withSecret = secret) => createHmac("sha256", withSecret).update(text).digest("hex");
  let payment: { id: string; order_id: string; status: string; amount: number; currency: string };

  const connect = () => {
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_x"); vi.stubEnv("RAZORPAY_KEY_SECRET", secret); vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "hook");
    payment = { id: "pay_1", order_id: "order_1", status: "captured", amount: 59900, currency: "INR" };
    vi.stubGlobal("fetch", vi.fn(async (url: string) => answer(String(url).endsWith("/orders") ? { id: "order_1" } : payment)));
  };
  const buy = () => call("/billing/checkout", { as: "ana", json: { sku: "plan-creator" } });
  const confirm = (signature = sign("order_1|pay_1"), as = "ana") => call("/billing/confirm", { as, json: { orderId: "order_1", paymentId: "pay_1", signature } });

  test("without keys it says payments are off", async () => {
    expect(await buy()).toMatchObject({ status: 503, code: "NOT_CONFIGURED" });
  });

  test("a real payment gives the plan and credits once", async () => {
    connect();
    expect((await buy()).data).toMatchObject({ orderId: "order_1", amount: 59900 });
    expect((await confirm()).data.status).toBe("paid");
    expect((await confirm()).data.status).toBe("paid");
    const event = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: payment } } });
    const hook = (signature: string) => api().request("/api/v1/webhooks/razorpay", { method: "POST", body: event, headers: { "x-razorpay-signature": signature } });
    expect((await hook(sign(event, "hook"))).status).toBe(200);
    expect((await hook("forged")).status).toBe(403);
    expect((await call("/me", { as: "ana" })).data).toMatchObject({ balance: 375, workspace: { plan: "creator" } });
    vi.unstubAllGlobals();
  });

  test("forged, short, unfinished or borrowed payments give nothing", async () => {
    connect();
    await buy();
    expect((await confirm(sign("order_1|pay_1", "guess"))).status).toBe(400);
    expect((await confirm(undefined, "ben")).status).toBe(404);
    payment = { ...payment, amount: 100 };
    expect((await confirm()).status).toBe(400);
    payment = { ...payment, amount: 59900, status: "authorized" };
    expect((await confirm()).data.status).toBe("pending");
    expect((await call("/me", { as: "ana" })).data).toMatchObject({ balance: 25, workspace: { plan: "free" } });
    vi.unstubAllGlobals();
  });
});

test("video players can ask for part of a file", () => {
  expect(parseRange("bytes=0-99", 1000)).toEqual({ start: 0, end: 99 });
  expect(parseRange("bytes=900-", 1000)).toEqual({ start: 900, end: 999 });
  expect(parseRange("bytes=-100", 1000)).toEqual({ start: 900, end: 999 });
  for (const bad of [undefined, "bytes=-", "bytes=1000-", "bytes=5-2", "items=0-1"]) expect(parseRange(bad, 1000)).toBeNull();
});

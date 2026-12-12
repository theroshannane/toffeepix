import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { schema } from "@/server/db/client";
import { picture, startApp, type TestApp } from "./api-helpers";

let app: TestApp;
beforeEach(async () => { app = await startApp(); });

const cookieOf = (res: Response): string => (res.headers.get("set-cookie") ?? "").split(";")[0]!;
const asIn = (cookie: string) => ({ cookie });
async function spaceOf(as: string): Promise<string> {
  return ((await app.call("/team", { as })).data as { workspace: { id: string } }).workspace.id;
}
async function invite(role: string, as = "ana", headers: Record<string, string> = {}): Promise<string> {
  const res = await app.call("/team/invites", { as, json: { role }, headers });
  expect(res.status).toBe(201);
  return (res.data.link as string).split("/join/")[1]!;
}
async function join(token: string, as = "ben"): Promise<string> {
  const res = await app.raw(`/invites/${token}/accept`, { as, json: {} });
  expect(res.status).toBe(200);
  return cookieOf(res);
}

describe("teams", () => {
  test("an invite brings someone into the workspace, once", async () => {
    const anas = await spaceOf("ana");
    const token = await invite("member");
    const cookie = await join(token);
    expect(cookie).toMatch(/^uci_space=/);
    const team = await app.call("/team", { as: "ben", headers: asIn(cookie) });
    expect(team.data.workspace.id).toBe(anas);
    expect(team.data.role).toBe("member");
    expect(team.data.members.map((m: { name: string }) => m.name).sort()).toEqual(["ana", "ben"]);
    expect(team.data.spaces).toHaveLength(2);
    // Without the cookie ben is back in his own.
    expect(await spaceOf("ben")).not.toBe(anas);
    await app.addUser("cat");
    expect((await app.call(`/invites/${token}/accept`, { as: "cat", json: {} })).status).toBe(404);
  });

  test("a chosen workspace the person is not in is ignored", async () => {
    const anas = await spaceOf("ana");
    expect(await spaceOf("ben")).not.toBe(anas);
    const team = await app.call("/team", { as: "ben", headers: { cookie: `uci_space=${anas}` } });
    expect(team.data.workspace.id).not.toBe(anas);
    expect((await app.call("/team/switch", { as: "ben", json: { workspaceId: anas } })).status).toBe(404);
  });

  test("someone who may only look cannot change anything", async () => {
    const cookie = await join(await invite("viewer"));
    const h = asIn(cookie);
    expect((await app.call("/projects", { as: "ben", headers: h })).status).toBe(200);
    const made = await app.call("/projects", { as: "ben", headers: h, json: { name: "Nope" } });
    expect(made.status).toBe(403);
    expect((await app.call("/team/invites", { as: "ben", headers: h, json: { role: "member" } })).status).toBe(403);
    // They can still go back to their own workspace and leave this one.
    expect((await app.call("/team/members/me", { as: "ben", headers: h, method: "DELETE" })).status).toBe(200);
  });

  test("members cannot invite or pay, and only the owner names admins", async () => {
    const member = asIn(await join(await invite("member")));
    expect((await app.call("/team/invites", { as: "ben", headers: member, json: { role: "member" } })).status).toBe(403);
    expect((await app.call("/billing/checkout", { as: "ben", headers: member, json: { sku: "credits-100" } })).status).toBe(403);
    await app.addUser("cat");
    const admin = asIn(await join(await invite("admin"), "cat"));
    expect((await app.call("/team/invites", { as: "cat", headers: admin, json: { role: "admin" } })).status).toBe(403);
    expect((await app.call("/team/invites", { as: "cat", headers: admin, json: { role: "viewer" } })).status).toBe(201);
    const ana = app.people.ana!.id;
    expect((await app.call(`/team/members/${ana}`, { as: "cat", headers: admin, method: "DELETE" })).status).toBe(403);
    expect((await app.call(`/team/members/${ana}`, { as: "cat", headers: admin, method: "PATCH", json: { role: "viewer" } })).status).toBe(403);
    expect((await app.call(`/team/members/${app.people.ben!.id}`, { as: "ana", method: "PATCH", json: { role: "viewer" } })).status).toBe(200);
  });

  test("work made in a team workspace belongs to it", async () => {
    const cookie = await join(await invite("member"));
    const made = await app.call("/projects", { as: "ben", headers: asIn(cookie), json: { name: "Shared shoot" } });
    expect(made.status).toBe(201);
    const [row] = await app.db.select().from(schema.projects).where(eq(schema.projects.id, made.data.id));
    expect(row!.workspaceId).toBe(await spaceOf("ana"));
    expect((await app.call(`/projects/${made.data.id}`, { as: "ana" })).status).toBe(200);
  });

  test("a new team starts empty and the maker owns it", async () => {
    const res = await app.raw("/teams", { as: "ana", json: { name: "Studio North" } });
    expect(res.status).toBe(201);
    const team = await app.call("/team", { as: "ana", headers: asIn(cookieOf(res)) });
    expect(team.data).toMatchObject({ role: "owner", workspace: { name: "Studio North", isPersonal: false } });
  });
});

describe("client review links", () => {
  async function shareOne(json: Record<string, unknown> = {}) {
    const asset = (await app.upload("ana", await picture())).data.id as string;
    const project = (await app.call("/projects", { as: "ana", json: { name: "Launch", client: "Acme" } })).data.id as string;
    const res = await app.call(`/projects/${project}/shares`, { as: "ana", json: { assetIds: [asset], note: "Round one", ...json } });
    expect(res.status).toBe(201);
    return { asset, project, token: (res.data.link as string).split("/review/")[1]!, shareId: res.data.id as string };
  }

  test("a client sees the files and says yes with no account", async () => {
    const { asset, project, token } = await shareOne();
    const page = await app.call(`/review/${token}`);
    expect(page.status).toBe(200);
    expect(page.data).toMatchObject({ project: "Launch", client: "Acme", note: "Round one", mayDownload: false });
    expect(page.data.files).toHaveLength(1);
    expect((await app.raw(`/review/${token}/files/${asset}`)).status).toBe(200);
    expect((await app.raw(`/review/${token}/files/${asset}?download=1`)).status).toBe(403);
    expect((await app.call(`/review/${token}/answers`, { json: { who: "Priya", assetId: asset, verdict: "change", text: "" } })).status).toBe(400);
    expect((await app.call(`/review/${token}/answers`, { json: { who: "Priya", assetId: asset, verdict: "change", text: "Warmer light" } })).status).toBe(201);
    expect((await app.call(`/review/${token}/answers`, { json: { who: "Priya", assetId: asset, verdict: "yes" } })).status).toBe(201);
    const [row] = await app.db.select().from(schema.assets).where(eq(schema.assets.id, asset));
    expect(row!.approvedAt).not.toBeNull();
    const back = await app.call(`/projects/${project}/shares`, { as: "ana" });
    expect(back.data[0].answers.map((a: { verdict: string }) => a.verdict).sort()).toEqual(["change", "yes"]);
  });

  test("a closed or wrong link shows nothing", async () => {
    const { token, shareId } = await shareOne();
    const other = (await app.upload("ana", await picture(400, 400, "#ff0000"))).data.id as string;
    expect((await app.raw(`/review/${token}/files/${other}`)).status).toBe(404);
    expect((await app.call(`/review/${token}/answers`, { json: { who: "x", assetId: other, verdict: "yes" } })).status).toBe(404);
    expect((await app.call(`/review/${"a".repeat(32)}`)).status).toBe(404);
    expect((await app.call(`/shares/${shareId}`, { as: "ben", method: "DELETE" })).status).toBe(200);
    expect((await app.call(`/review/${token}`)).status).toBe(200);
    await app.call(`/shares/${shareId}`, { as: "ana", method: "DELETE" });
    expect((await app.call(`/review/${token}`)).status).toBe(404);
  });

  test("only your own files and projects can be shared", async () => {
    const bens = (await app.upload("ben", await picture())).data.id as string;
    const project = (await app.call("/projects", { as: "ana", json: { name: "P" } })).data.id as string;
    expect((await app.call(`/projects/${project}/shares`, { as: "ana", json: { assetIds: [bens] } })).status).toBe(404);
    expect((await app.call(`/projects/${project}/shares`, { as: "ben", json: { assetIds: [bens] } })).status).toBe(404);
  });

  test("downloads work when allowed", async () => {
    const { asset, token } = await shareOne({ mayDownload: true });
    const res = await app.raw(`/review/${token}/files/${asset}?download=1`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toContain("attachment");
  });
});

describe("templates", () => {
  const flow = [
    { id: "site-url", name: "Website", kind: "text-in", set: { example: "shop.com", value: "private.com" } },
    { id: "read", name: "Read", kind: "site", set: { address: "{{site-url}}" } },
    { id: "out", name: "Send", kind: "send", set: { address: "https://hooks.example.com/secret", note: "{{read}}" } },
  ];

  async function shared(): Promise<string> {
    const wf = (await app.call("/workflows", { as: "ana", json: { name: "Mine", steps: flow } })).data.id as string;
    const res = await app.call("/templates", { as: "ana", json: { kind: "workflow", sourceId: wf, title: "Site to hook", about: "Reads a page" } });
    expect(res.status).toBe(201);
    expect(res.data.status).toBe("waiting");
    return res.data.id as string;
  }

  test("a shared workflow shows only once approved, without private things", async () => {
    const id = await shared();
    expect((await app.call(`/templates/${id}`, { as: "ben" })).status).toBe(404);
    expect((await app.call(`/admin/templates/${id}`, { as: "ana", json: { status: "live" } })).status).toBe(404);
    vi.stubEnv("ADMIN_EMAILS", app.people.ana!.email);
    expect((await app.call("/admin/templates", { as: "ana" })).data).toHaveLength(1);
    expect((await app.call(`/admin/templates/${id}`, { as: "ana", json: { status: "live" } })).status).toBe(200);
    const list = await app.call("/templates?kind=workflow", { as: "ben" });
    expect(list.data.map((t: { id: string }) => t.id)).toContain(id);
    const got = await app.call(`/templates/${id}/install`, { as: "ben", json: {} });
    expect(got.status).toBe(201);
    const [copy] = await app.db.select().from(schema.workflows).where(eq(schema.workflows.id, got.data.id));
    const steps = (copy!.content as { steps: { id: string; set: Record<string, unknown> }[] }).steps;
    expect(steps.find((s) => s.id === "out")!.set.address).toBe("");
    expect(steps.find((s) => s.id === "site-url")!.set.value).toBeUndefined();
    expect(copy!.workspaceId).not.toBe((await app.db.select().from(schema.templates).where(eq(schema.templates.id, id)))[0]!.workspaceId);
    expect((await app.call(`/templates/${id}`, { as: "ben" })).data.uses).toBe(1);
  });

  test("reviews come from others, and reports take a template down", async () => {
    const id = await shared();
    vi.stubEnv("ADMIN_EMAILS", app.people.ana!.email);
    await app.call(`/admin/templates/${id}`, { as: "ana", json: { status: "live" } });
    expect((await app.call(`/templates/${id}/reviews`, { as: "ana", json: { stars: 5 } })).status).toBe(403);
    expect((await app.call(`/templates/${id}/reviews`, { as: "ben", json: { stars: 4, text: "Handy" } })).status).toBe(201);
    expect((await app.call(`/templates/${id}/reviews`, { as: "ben", json: { stars: 2 } })).status).toBe(201);
    const seen = await app.call(`/templates/${id}`, { as: "ben" });
    expect(seen.data).toMatchObject({ stars: 2, reviews: 1 });
    for (const name of ["cat", "dan", "eve"]) {
      await app.addUser(name);
      expect((await app.call(`/templates/${id}/report`, { as: name, json: { why: "Spam" } })).status).toBe(200);
    }
    expect((await app.call(`/templates/${id}`, { as: "ben" })).status).toBe(404);
  });

  test("agents and looks are shared without memory or pictures", async () => {
    const agent = (await app.call("/agents", { as: "ana", json: { name: "Helper", instructions: "Make tidy product pictures", tools: ["make_picture"], budget: 20, asks: "always", memory: "Client is Acme" } })).data.id as string;
    const res = await app.call("/templates", { as: "ana", json: { kind: "agent", sourceId: agent, title: "Product helper" } });
    const [row] = await app.db.select().from(schema.templates).where(eq(schema.templates.id, res.data.id));
    expect(row!.content).not.toHaveProperty("memory");
    expect((await app.call("/templates", { as: "ben", json: { kind: "agent", sourceId: agent, title: "Stolen" } })).status).toBe(404);
  });
});

describe("memory", () => {
  test("shows what is kept and forgets it on request", async () => {
    await app.call("/agents", { as: "ana", json: { name: "Helper", instructions: "Make tidy product pictures", tools: [], budget: 0, asks: "always", memory: "Likes blue" } });
    expect((await app.call("/memory/prefs", { as: "ana", method: "PUT", json: { quality: "premium", aspect: "9:16" } })).status).toBe(200);
    const kept = await app.call("/memory", { as: "ana" });
    expect(kept.data.prefs).toEqual({ quality: "premium", aspect: "9:16" });
    expect(kept.data.agents).toHaveLength(1);
    expect((await app.call("/memory", { as: "ben" })).data.agents).toHaveLength(0);
    await app.call("/memory", { as: "ana", method: "DELETE" });
    const after = await app.call("/memory", { as: "ana" });
    expect(after.data).toMatchObject({ prefs: {}, agents: [] });
  });
});

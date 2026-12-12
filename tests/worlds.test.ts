import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { asPhotograph, BLANK_WORLD, hourName, type World } from "@/lib/world";
import { schema } from "@/server/db/client";
import { toWorld } from "@/server/worlds";
import { newKey, picture, startApp } from "./api-helpers";

type App = Awaited<ReturnType<typeof startApp>>;
let app: App;
beforeEach(async () => { app = await startApp(); });

const makeWorld = async (as: string, words = "A courtyard"): Promise<string> => (await app.call("/worlds", { as, json: { words } })).data.id;

describe("worlds", () => {
  it("names the hours of the day", () => {
    expect([2, 6, 12, 19, 23].map(hourName)).toEqual(["night", "sunrise", "the middle of the day", "sunset", "night"]);
  });

  it("tells the picture model what is there, and to keep it in place", () => {
    const world: World = { ...BLANK_WORLD, about: "A stone courtyard", hour: 19, weather: "rain", things: [{ id: "a", name: "Old well", shape: "cylinder", at: [0, 0, 0], turn: 0, size: [1, 1, 1], color: "#888888" }] };
    const words = asPhotograph(world, "Lit windows.");
    expect(words).toContain("Old well");
    expect(words).toContain("sunset, steady rain");
    expect(words).toMatch(/same place/);
    expect(words).toContain("Lit windows.");
  });

  it("brings a wild layout back into range", () => {
    const world = toWorld({ about: "x", ground: "grass", hour: 31, weather: "clear", things: [{ name: "Wall", shape: "wall", x: 99999, y: 0, z: Number.NaN, turn: 725, width: 8, height: 0, depth: 0.2, color: "red" }], camera: { x: 0, y: -4, z: 9, lookX: 0, lookY: 1, lookZ: 0 } });
    expect(world.hour).toBe(24);
    expect(world.things[0]).toMatchObject({ at: [400, 0, -400], turn: 5, size: [2, 0.02, 1], color: "#e7e3da" });
    expect(world.views[0]!.from[1]).toBe(0.3);
  });

  it("builds, saves, keeps versions and goes back", async () => {
    const id = await makeWorld("ana");
    const first = (await app.call(`/worlds/${id}`, { as: "ana" })).data;
    expect(first.content.things.length).toBeGreaterThan(3);
    expect((await app.call(`/worlds/${id}/versions`, { as: "ana", json: { label: "Before" } })).status).toBe(201);
    expect((await app.call(`/worlds/${id}`, { as: "ana", method: "PUT", json: { content: { ...first.content, hour: 22, things: [] } } })).status).toBe(200);
    const now = (await app.call(`/worlds/${id}`, { as: "ana" })).data;
    expect(now.content.things).toEqual([]);
    const back = (await app.call(`/worlds/${id}/restore`, { as: "ana", json: { versionId: now.versions[0].id } })).data;
    expect(back.content.things.length).toBe(first.content.things.length);
    expect(back.versions[0].label).toBe("Before going back");
  });

  it("starts empty, or around a 3D object", async () => {
    const empty = (await app.call(`/worlds/${await makeWorld("ana", "")}`, { as: "ana" })).data;
    expect(empty.content.things).toEqual([]);
    await app.call("/jobs", { as: "ana", json: { kind: "model", quality: "standard", prompt: "A chair", aspect: "1:1", durationSec: 0, count: 1, references: [], idempotencyKey: newKey() } });
    await app.runAll();
    const [object] = (await app.call("/assets?kind=model", { as: "ana" })).data;
    const { id } = (await app.call("/worlds", { as: "ana", json: { objectId: object.id } })).data;
    const world = (await app.call(`/worlds/${id}`, { as: "ana" })).data;
    expect(world.content.things[0]).toMatchObject({ shape: "object", assetId: object.id });
    const mine = await makeWorld("ben", "");
    const stolen = await app.call(`/worlds/${mine}`, { as: "ben", method: "PUT", json: { content: world.content } });
    expect(stolen.status).toBe(404);
  });

  it("refuses odd content and other people's worlds", async () => {
    const id = await makeWorld("ana");
    const { content } = (await app.call(`/worlds/${id}`, { as: "ana" })).data;
    expect((await app.call(`/worlds/${id}`, { as: "ana", method: "PUT", json: { content: { ...content, ground: "lava" } } })).status).toBe(400);
    expect((await app.call(`/worlds/${id}`, { as: "ana", method: "PUT", json: { content: { ...content, hour: 99 } } })).status).toBe(400);
    for (const [method, path, json] of [["GET", `/worlds/${id}`], ["PUT", `/worlds/${id}`, { title: "Mine" }], ["DELETE", `/worlds/${id}`], ["POST", `/worlds/${id}/versions`, { label: "x" }]] as const) expect((await app.call(path, { as: "ben", method, json })).status).toBe(404);
  });

  it("makes a view look real, at the price it quoted", async () => {
    const id = await makeWorld("ana");
    const asset = (await app.upload("ana", await picture(1344, 768))).data;
    const price = (await app.call(`/worlds/${id}/real/price`, { as: "ana", json: { assetId: asset.id } })).data;
    expect(price.credits).toBeGreaterThan(0);
    const job = (await app.call(`/worlds/${id}/real`, { as: "ana", json: { assetId: asset.id, extra: "Wet stone", idempotencyKey: newKey() } })).data;
    const [row] = await app.db.select().from(schema.jobs).where(eq(schema.jobs.id, job.id));
    expect(row!.creditsReserved).toBe(price.credits);
    expect((row!.input as { sent: string }).sent).toContain("Wet stone");
    await app.runAll();
    const world = (await app.call(`/worlds/${id}`, { as: "ana" })).data;
    expect(world.jobs).toHaveLength(1);
    expect(world.jobs[0].asset.kind).toBe("image");
  });
});

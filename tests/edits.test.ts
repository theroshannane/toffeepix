import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { findModel, nearestAspect } from "@/lib/models";
import { SCENES } from "@/lib/products";
import { findTool, TOOLS } from "@/lib/tools";
import { checkClip, isClip } from "@/server/clip-file";
import { schema } from "@/server/db/client";
import { sidesFor } from "@/server/edits";
import { dress, photograph, type Look, type Product } from "@/server/looks";
import { checkModel, sampleModel } from "@/server/model-file";
import { falOutputs, falRequest } from "@/server/providers/fal";
import type { ProviderJob } from "@/server/providers/types";
import { housekeeping } from "@/server/worker-loop";
import { newKey, picture, startApp, type TestApp } from "./api-helpers";

let app: TestApp;
const dir = mkdtempSync(path.join(os.tmpdir(), "uci-clips-"));
function clip(name: string, seconds: number, args: string[] = []): Buffer {
  const file = path.join(dir, name);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `testsrc=size=640x360:rate=24:duration=${seconds}`, "-f", "lavfi", "-i", `sine=frequency=440:duration=${seconds}`, "-pix_fmt", "yuv420p", ...args, file]);
  return readFileSync(file);
}
const mp4 = clip("a.mp4", 3);

beforeEach(async () => { app = await startApp(); });

const image = async (as = "ana", w = 900, h = 600) => (await app.upload(as, await picture(w, h))).data.id as string;
const edit = (json: Record<string, unknown>, as = "ana") => app.call("/edits", { as, json: { idempotencyKey: newKey(), ...json } });

describe("the tools", () => {
  test("every tool names models that exist and make the right kind of file", () => {
    for (const tool of TOOLS) for (const id of tool.models) { expect(findModel(id), id).toBeDefined(); expect(findModel(id)!.kind).toBe(tool.makes); expect(findModel(id)!.tool).toBe(true); }
  });

  test("every tool's fal request can be built", () => {
    const ref = { assetId: "a", mime: "image/jpeg", path: "/x" };
    for (const id of TOOLS.flatMap((t) => t.models).concat("motion-lite", "world-film", "object-fast", "object-tripo", "object-hunyuan")) {
      const job: ProviderJob = { id: "j", model: findModel(id)!, prompt: "words", aspect: "16:9", durationSec: 5, references: [ref], files: { video: ref, audio: ref, mask: ref }, expand: { left: 1, right: 1, top: 0, bottom: 0 }, requestId: null, meta: {} };
      const { endpoint, body } = falRequest(job);
      expect(endpoint).toMatch(/^[\w.-]+\/[\w./-]+$/);
      expect(Object.values(body).every((v) => v !== undefined), `${id} ${JSON.stringify(body)}`).toBe(true);
    }
  });

  test("the nearest shape is found for any size", () => {
    expect(nearestAspect(1920, 1080)).toBe("16:9");
    expect(nearestAspect(1000, 1010)).toBe("1:1");
    expect(nearestAspect(1080, 1920)).toBe("9:16");
    expect(nearestAspect(null, null)).toBe("1:1");
  });

  test("a new shape adds only where it must, with the picture in the middle", () => {
    expect(sidesFor(1000, 1000, "16:9")).toEqual({ left: 389, right: 389, top: 0, bottom: 0 });
    expect(sidesFor(1600, 900, "16:9")).toEqual({ left: 0, right: 0, top: 0, bottom: 0 });
    const tall = sidesFor(900, 900, "9:16");
    expect(tall.left).toBe(0);
    expect(tall.top + tall.bottom).toBe(700);
  });
});

describe("editing a picture", () => {
  test("an edit makes a new file linked to the first one, and is charged", async () => {
    const id = await image();
    const price = await app.call("/edits/price", { as: "ana", json: { tool: "change", assetId: id, words: "Make it winter" } });
    expect(price.data).toMatchObject({ enough: true });
    const made = await edit({ tool: "change", assetId: id, words: "Make it winter" });
    expect(made.status).toBe(201);
    expect(made.data.tool).toBe("change");
    await app.runAll();
    const job = (await app.call(`/jobs/${made.data.id}`, { as: "ana" })).data;
    expect(job.status).toBe("completed");
    expect(job.asset.parentId).toBe(id);
    expect(job.creditsCharged).toBe(price.data.credits);
    const versions = (await app.call(`/assets/${job.asset.id}/versions`, { as: "ana" })).data;
    expect(versions.map((v: { id: string }) => v.id)).toEqual([id, job.asset.id]);
  });

  test("the model is told to keep the rest as it was", async () => {
    const made = await edit({ tool: "background", assetId: await image(), words: "a beach" });
    const [row] = await app.db.select().from(schema.jobs).where(eq(schema.jobs.id, made.data.id));
    expect(row!.input.sent).toContain("Keep the subject exactly");
    expect(row!.input.prompt).toBe("a beach");
  });

  test("missing words, masks and shapes are asked for", async () => {
    const id = await image();
    expect((await edit({ tool: "change", assetId: id })).code).toBe("INVALID");
    expect((await edit({ tool: "repaint", assetId: id, words: "tulips" })).error).toContain("Brush");
    expect((await edit({ tool: "expand", assetId: id })).error).toContain("shape");
    expect((await edit({ tool: "nope", assetId: id })).code).toBe("INVALID");
  });

  test("a mask must fit its picture, and is never listed", async () => {
    const id = await image();
    const wrong = (await app.upload("ana", await picture(400, 400), "m.png", { helper: "1" })).data.id;
    expect((await edit({ tool: "repaint", assetId: id, words: "tulips", maskId: wrong })).error).toContain("does not fit");
    const right = (await app.upload("ana", await picture(900, 600), "m.png", { helper: "1" })).data.id;
    expect((await edit({ tool: "repaint", assetId: id, words: "tulips", maskId: right })).status).toBe(201);
    expect((await app.call("/assets", { as: "ana" })).data.map((a: { id: string }) => a.id)).toEqual([id]);
    await app.db.update(schema.assets).set({ createdAt: new Date(Date.now() - 3 * 86_400_000) }).where(eq(schema.assets.id, right));
    await housekeeping(app.db);
    expect(await app.db.select().from(schema.assets).where(eq(schema.assets.id, right))).toHaveLength(0);
  });

  test("nobody can edit someone else's file", async () => {
    const id = await image("ben");
    expect((await edit({ tool: "cutout", assetId: id })).status).toBe(404);
    expect((await app.call(`/assets/${id}/versions`, { as: "ana" })).status).toBe(404);
  });

  test("video tools refuse pictures", async () => {
    expect((await edit({ tool: "clip-sharpen", assetId: await image() })).error).toContain("videos");
  });
});

describe("clips people bring", () => {
  test("MP4 and WebM are kept as plain MP4 with a cover", async () => {
    const webm = clip("b.webm", 2, ["-c:v", "libvpx", "-b:v", "400k", "-c:a", "libopus"]);
    expect(isClip(mp4)).toBe(true);
    expect(isClip(webm)).toBe(true);
    const kept = await checkClip(webm);
    expect(kept).toMatchObject({ mime: "video/mp4", width: 640, height: 360 });
    expect(kept.poster!.length).toBeGreaterThan(500);
    expect(isClip(await picture())).toBe(false);
  }, 30_000);

  test("hidden details in the file are dropped", async () => {
    const tagged = clip("c.mp4", 1, ["-metadata", "comment=secret-place", "-metadata", "location=+19.0760+072.8777/"]);
    expect(tagged.includes("secret-place")).toBe(true);
    expect((await checkClip(tagged)).bytes.includes("secret-place")).toBe(false);
  }, 30_000);

  test("something pretending to be a video is refused", async () => {
    const fake = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(400, 1)]);
    expect((await app.upload("ana", fake, "x.mp4")).code).toBe("INVALID");
  });

  test("an uploaded clip can be changed, and lip sync asks for a voice and a yes", async () => {
    const up = await app.upload("ana", mp4, "walk.mp4");
    expect(up.data).toMatchObject({ kind: "video", hasPoster: true });
    const made = await edit({ tool: "clip-change", assetId: up.data.id, words: "make it night" });
    expect(made.status).toBe(201);
    await app.runAll();
    expect((await app.call(`/jobs/${made.data.id}`, { as: "ana" })).data.asset.parentId).toBe(up.data.id);
    expect((await edit({ tool: "clip-lips", assetId: up.data.id, agreed: true })).error).toContain("voice");
    expect((await edit({ tool: "clip-lips", assetId: up.data.id })).error).toContain("right to use");
  }, 40_000);

  test("a movement is copied onto a picture only with permission", async () => {
    const [face, move] = [await image(), (await app.upload("ana", mp4, "dance.mp4")).data.id];
    expect((await edit({ tool: "motion", assetId: face, otherId: move })).code).toBe("INVALID");
    const made = await edit({ tool: "motion", assetId: face, otherId: move, agreed: true });
    expect(made.status).toBe(201);
    const [row] = await app.db.select().from(schema.jobs).where(eq(schema.jobs.id, made.data.id));
    expect(row!.input).toMatchObject({ files: { video: move }, references: [face], parentId: face });
  }, 30_000);

  test("the price follows the clip's length", async () => {
    vi.stubEnv("FAL_KEY", "test");
    const up = await app.upload("ana", mp4, "walk.mp4");
    const price = (await app.call("/edits/price", { as: "ana", json: { tool: "clip-change", assetId: up.data.id, words: "night" } })).data;
    expect(price.model).toBe("FLUX 3 video edit");
    expect(price.durationSec).toBeGreaterThanOrEqual(3);
    expect(price.durationSec).toBeLessThanOrEqual(4);
  }, 30_000);
});

describe("3D objects", () => {
  test("a good file is kept and counted", async () => {
    const kept = await checkModel(sampleModel());
    expect(kept).toMatchObject({ mime: "model/gltf-binary", ext: "glb", triangles: 72 });
  });

  test("a file that points elsewhere, or is empty, is refused", async () => {
    const bad = sampleModel();
    await expect(checkModel(Buffer.from("hello there, this is not a model at all"))).rejects.toThrow("could not be read");
    const json = JSON.stringify({ asset: { version: "2.0" }, buffers: [{ uri: "http://evil.example/x.bin" }], meshes: [] });
    const padded = json + " ".repeat((4 - (json.length % 4)) % 4);
    const head = Buffer.alloc(20);
    head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + padded.length, 8); head.writeUInt32LE(padded.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
    await expect(checkModel(Buffer.concat([head, Buffer.from(padded)]))).rejects.toThrow("incomplete");
    expect(bad.length).toBeGreaterThan(1000);
  });

  test("one is made from words, and its cover can be saved", async () => {
    const made = await app.call("/jobs", { as: "ana", json: { kind: "model", quality: "standard", aspect: "1:1", prompt: "A wooden chair", idempotencyKey: newKey() } });
    expect(made.status).toBe(201);
    await app.runAll();
    const asset = (await app.call(`/jobs/${made.data[0].id}`, { as: "ana" })).data.asset;
    expect(asset).toMatchObject({ kind: "model", triangles: 72, hasPoster: false });
    const file = await app.raw(`/assets/${asset.id}/file`, { as: "ana" });
    expect(file.headers.get("content-type")).toBe("model/gltf-binary");
    const form = new FormData();
    form.set("file", new File([new Uint8Array(await picture())], "c.png"));
    expect((await app.call(`/assets/${asset.id}/cover`, { as: "ana", form })).status).toBe(200);
    expect((await app.call(`/assets?kind=model`, { as: "ana" })).data[0].hasPoster).toBe(true);
    expect((await app.raw(`/assets/${asset.id}/file?w=640`, { as: "ana" })).status).toBe(200);
  });

  test("a picture alone is enough, words alone are enough, nothing is not", async () => {
    const id = await image();
    const base = { kind: "model", quality: "economy", aspect: "1:1" };
    expect((await app.call("/jobs", { as: "ana", json: { ...base, references: [id], idempotencyKey: newKey() } })).status).toBe(201);
    expect((await app.call("/jobs", { as: "ana", json: { ...base, idempotencyKey: newKey() } })).code).toBe("INVALID");
  });

  test("fal's 3D answers are understood", () => {
    expect(falOutputs({ model_glb: { url: "https://x/a.glb" }, thumbnail: { url: "https://x/a.png" } })).toEqual({ state: "done", outputs: [{ url: "https://x/a.glb", coverUrl: "https://x/a.png" }] });
    expect(falOutputs({ model_mesh: { url: "https://x/b.glb" }, textures: [] })).toMatchObject({ state: "done", outputs: [{ url: "https://x/b.glb" }] });
  });
});

describe("looks and products", () => {
  const look = { name: "Warm film", words: "Soft window light, grainy film", colors: ["#aa5500"], references: ["r1", "r2"] } as unknown as Look;

  test("a look adds its words, colours and only as many pictures as fit", () => {
    const out = dress({ prompt: "A cup", references: ["mine"], kind: "image" }, look, 2);
    expect(out.references).toEqual(["mine", "r1"]);
    expect(out.sent).toContain("Soft window light, grainy film.");
    expect(out.sent).toContain("#aa5500");
    expect(out.sent).toContain("Reference picture 2 shows this look");
    expect(dress({ prompt: "A cup", references: [], kind: "video" }, look, 1).references).toEqual([]);
  });

  test("a saved look is used, and belongs to its owner", async () => {
    const saved = await app.call("/looks", { as: "ana", json: { name: "Warm", words: "Golden hour, long shadows", colors: ["#ffaa00"] } });
    expect(saved.status).toBe(201);
    const made = await app.call("/jobs", { as: "ana", json: { kind: "image", quality: "economy", aspect: "1:1", prompt: "A cup on a table", lookId: saved.data.id, idempotencyKey: newKey() } });
    const [row] = await app.db.select().from(schema.jobs).where(eq(schema.jobs.id, made.data[0].id));
    expect(row!.input.sent).toContain("Golden hour");
    expect(made.data[0].prompt).toBe("A cup on a table");
    expect((await app.call(`/looks/${saved.data.id}`, { as: "ben", method: "DELETE" })).status).toBe(404);
    expect((await app.call("/jobs", { as: "ben", json: { kind: "image", quality: "economy", aspect: "1:1", prompt: "A cup on a table", lookId: saved.data.id, idempotencyKey: newKey() } })).status).toBe(404);
    expect((await app.call("/looks/read", { as: "ana", json: { references: [await image()] } })).data.colors).toHaveLength(5);
  });

  test("a product is always shown as it is", () => {
    const text = photograph({ name: "Mug", facts: "Holds 300 ml", references: ["a"] } as unknown as Product, SCENES[0]!.prompt, "");
    expect(text).toContain("exactly as shown");
    expect(text).toContain("Add no label, claim");
    expect(text).toContain("Holds 300 ml");
  });

  test("product pictures: one for each scene, priced first", async () => {
    const product = await app.call("/products", { as: "ana", json: { name: "Mug", facts: "", references: [await image()] } });
    const scenes = ["plain", "home", "above"];
    const price = (await app.call(`/products/${product.data.id}/price`, { as: "ana", json: { scenes } })).data;
    expect(price.count).toBe(3);
    const made = await app.call(`/products/${product.data.id}/shots`, { as: "ana", json: { scenes, idempotencyKey: newKey() } });
    expect(made.data).toHaveLength(3);
    expect(made.data.reduce((s: number, j: { creditsReserved: number }) => s + j.creditsReserved, 0)).toBe(price.total);
    await app.runAll();
    expect((await app.call(`/products/${product.data.id}`, { as: "ana" })).data.jobs).toHaveLength(3);
    const bare = await app.call("/products", { as: "ana", json: { name: "Bowl" } });
    expect((await app.call(`/products/${bare.data.id}/price`, { as: "ana", json: { scenes } })).error).toContain("photo");
    expect((await app.call(`/products/${product.data.id}`, { as: "ben" })).status).toBe(404);
  });
});

test("every tool that shows a real person asks first", () => {
  for (const id of ["motion", "clip-lips"]) expect(findTool(id)!.agree).toBeTruthy();
});

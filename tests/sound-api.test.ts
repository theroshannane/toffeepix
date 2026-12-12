import { execFileSync } from "node:child_process";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createApi } from "@/server/api/app";
import { nearestAspect } from "@/server/api/sound";
import { schema, type Db } from "@/server/db/client";
import { advance, claim } from "@/server/jobs";
import { openSession, type User } from "@/server/session";
import { due, freshDb, ledgerGap } from "./helpers";

const ORIGIN = "http://localhost:3040";
let db: Db;
let people: Record<string, User>;
let key = 0;
const newKey = () => `sound-key-${++key}`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function call(path: string, as: string, json?: unknown, form?: FormData): Promise<{ status: number; data: any; error?: string }> {
  const app = createApi({ db: async () => db, user: async (headers) => people[headers.get("x-test-user") ?? ""] ?? null });
  const res = await app.request(`/api/v1${path}`, { method: json !== undefined || form ? "POST" : "GET", body: form ?? (json !== undefined ? JSON.stringify(json) : undefined), headers: { origin: ORIGIN, "x-test-user": as, ...(json !== undefined ? { "content-type": "application/json" } : {}) } });
  const parsed = await res.json() as { data?: unknown; error?: string };
  return { status: res.status, data: parsed.data, error: parsed.error };
}
const runAll = async () => { for (let i = 0; i < 3; i++) { await due(db); for (const job of await claim(db, 20)) await advance(db, job); } };
const say = { use: "voice", text: "Welcome to the harbour.", voices: ["Kore"] };

beforeEach(async () => {
  vi.unstubAllEnvs();
  db = await freshDb();
  vi.stubEnv("APP_URL", ORIGIN);
  people = {};
  for (const name of ["ana", "ben"]) {
    const [row] = await db.insert(schema.users).values({ name, email: `${name}@example.test` }).returning();
    people[name] = { id: row!.id, name, email: row!.email };
  }
});

describe("making sounds", () => {
  test("a voice is priced, made, kept and paid for once", async () => {
    expect((await call("/sound/estimate", "ana", say)).data).toMatchObject({ credits: 1, enough: true, model: "Sample voice" });
    const idempotencyKey = newKey();
    const [first, again] = [await call("/sound", "ana", { ...say, idempotencyKey }), await call("/sound", "ana", { ...say, idempotencyKey })];
    expect(first.status).toBe(201);
    expect(again.data.id).toBe(first.data.id);
    await runAll();
    const [asset] = (await call("/assets?kind=audio", "ana")).data;
    expect(asset).toMatchObject({ kind: "audio", mime: "audio/mpeg", use: "voice", voice: "Kore", title: "Welcome to the harbour." });
    expect(asset.peaks).toHaveLength(72);
    expect((await call("/me", "ana")).data.balance).toBe(24);
    expect(await ledgerGap(db, (await openSession(db, people.ana!)).workspaceId)).toBe(0);
  });

  test("music and effects work, and a two-voice script must name two people", async () => {
    expect((await call("/sound", "ana", { use: "music", text: "Slow piano", durationSec: 15, idempotencyKey: newKey() })).status).toBe(201);
    expect((await call("/sound", "ana", { use: "sound", text: "Waves", durationSec: 5, loop: true, idempotencyKey: newKey() })).status).toBe(201);
    expect(await call("/sound", "ana", { ...say, voices: ["Kore", "Puck"], idempotencyKey: newKey() })).toMatchObject({ status: 400 });
    expect((await call("/sound", "ana", { ...say, text: "Asha: Hello\nBen: Hi", voices: ["Kore", "Puck"], idempotencyKey: newKey() })).status).toBe(201);
    await runAll();
    expect((await call("/assets?kind=audio", "ana")).data).toHaveLength(3);
  });

  test("empty, too long and made-up voices are refused", async () => {
    expect((await call("/sound", "ana", { ...say, text: "", idempotencyKey: newKey() })).status).toBe(400);
    expect((await call("/sound", "ana", { use: "sound", text: "x".repeat(451), idempotencyKey: newKey() })).status).toBe(400);
    expect((await call("/sound", "ana", { ...say, voices: ["Famous Person"], idempotencyKey: newKey() })).status).toBe(400);
  });

  test("an MP3 of your own can be uploaded", async () => {
    const mp3 = execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "sine=frequency=300:duration=1", "-c:a", "libmp3lame", "-f", "mp3", "pipe:1"]);
    const form = new FormData();
    form.set("file", new File([new Uint8Array(mp3)], "my song.mp3", { type: "audio/mpeg" }));
    expect(await call("/assets", "ana", undefined, form)).toMatchObject({ status: 201, data: { kind: "audio", title: "my song", source: "upload" } });
  });
});

describe("putting sound on a video", () => {
  test("makes a new video for free and keeps the first", async () => {
    await call("/jobs", "ana", { kind: "video", quality: "economy", aspect: "16:9", durationSec: 5, prompt: "A boat leaves the harbour", idempotencyKey: newKey() });
    await call("/sound", "ana", { use: "music", text: "Slow piano", durationSec: 15, idempotencyKey: newKey() });
    await runAll();
    const all = (await call("/assets", "ana")).data as { id: string; kind: string }[];
    const [video, music] = [all.find((a) => a.kind === "video")!, all.find((a) => a.kind === "audio")!];
    const before = (await call("/me", "ana")).data.balance;
    expect((await call(`/videos/${video.id}/sound`, "ben", { audioId: music.id, idempotencyKey: newKey() })).status).toBe(404);
    expect((await call(`/videos/${video.id}/sound`, "ana", { audioId: video.id, idempotencyKey: newKey() })).status).toBe(404);
    expect((await call(`/videos/${video.id}/sound`, "ana", { audioId: music.id, idempotencyKey: newKey() })).status).toBe(201);
    await runAll();
    const videos = (await call("/assets?kind=video", "ana")).data;
    expect(videos).toHaveLength(2);
    expect(videos[0]).toMatchObject({ width: 640, madeBy: "Film cut" });
    expect((await call("/me", "ana")).data.balance).toBe(before);
  });

  test("the cutting room cannot be used without clips", async () => {
    expect((await call("/jobs", "ana", { kind: "video", quality: "standard", modelId: "film-cut", aspect: "16:9", prompt: "hello", idempotencyKey: newKey() })).status).toBe(400);
  });

  test("the closest shape is found", () => {
    expect(nearestAspect(1920, 1080)).toBe("16:9");
    expect(nearestAspect(720, 1280)).toBe("9:16");
    expect(nearestAspect(1000, 1010)).toBe("1:1");
    expect(nearestAspect(null, null)).toBe("16:9");
  });
});

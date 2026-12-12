import { strFromU8, unzipSync } from "fflate";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { buildCut, shotState, type FilmContent, type FilmJob, type Shot } from "@/lib/film";
import { createApi } from "@/server/api/app";
import { schema, type Db } from "@/server/db/client";
import { frameOrder, takeOrder } from "@/server/films";
import { advance, claim, type JobInput } from "@/server/jobs";
import { openSession, type User } from "@/server/session";
import { due, freshDb, ledgerGap } from "./helpers";

const ORIGIN = "http://localhost:3040";
let db: Db;
let people: Record<string, User>;
let key = 0;
const newKey = () => `film-key-${++key}`;

const raw = (path: string, as: string, json?: unknown, method?: string) => createApi({ db: async () => db, user: async (headers) => people[headers.get("x-test-user") ?? ""] ?? null })
  .request(`/api/v1${path}`, { method: method ?? (json !== undefined ? "POST" : "GET"), body: json !== undefined ? JSON.stringify(json) : undefined, headers: { origin: ORIGIN, "x-test-user": as, ...(json !== undefined ? { "content-type": "application/json" } : {}) } });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function call(path: string, as: string, json?: unknown, method?: string): Promise<{ status: number; data: any; error?: string }> {
  const res = await raw(path, as, json, method);
  const parsed = await res.json() as { data?: unknown; error?: string };
  return { status: res.status, data: parsed.data, error: parsed.error };
}
const runAll = async () => { for (let i = 0; i < 3; i++) { await due(db); for (const job of await claim(db, 30)) await advance(db, job); } };
const idea = { idea: "A potter opens her studio at dawn and makes one perfect cup", style: "documentary", seconds: 15, aspect: "16:9", voice: "Kore" };
const start = async (as = "ana", over = {}) => (await call("/films", as, { ...idea, ...over })).data.id as string;
const film = async (id: string, as = "ana") => (await call(`/films/${id}`, as)).data;
const sum = (f: { prices: { shots: Record<string, Record<string, { credits: number } | null>> } }, part: string, ids: string[]) => ids.reduce((n, s) => n + (f.prices.shots[s]![part]?.credits ?? 0), 0);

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

describe("making a film", () => {
  test("from an idea to a finished film with voice, music and captions", async () => {
    const id = await start();
    let f = await film(id);
    const ids = f.content.shots.map((s: Shot) => s.id);
    expect(ids).toEqual(["s1", "s2", "s3"]);
    expect(f).toMatchObject({ sample: true, jobs: [], balance: 25 });

    // Stills first.
    expect((await call(`/films/${id}/make`, "ana", { what: "frames", shotIds: ids, total: sum(f, "frame", ids), idempotencyKey: newKey() })).status).toBe(200);
    await runAll();
    f = await film(id);
    expect(f.jobs.filter((j: FilmJob) => j.asset)).toHaveLength(3);

    // One clip, grown from its still.
    await call(`/films/${id}/make`, "ana", { what: "takes", shotIds: ["s1"], total: sum(f, "take", ["s1"]), idempotencyKey: newKey() });
    const clip = (await film(id)).jobs.find((j: { part: string }) => j.part === "take:s1");
    expect(clip.references).toEqual([f.jobs.find((j: { part: string }) => j.part === "frame:s1").asset.id]);

    // Voice for the shots with a line, then music.
    await call(`/films/${id}/make`, "ana", { what: "lines", shotIds: ids, total: 99, idempotencyKey: newKey() });
    await call(`/films/${id}/make`, "ana", { what: "music", total: 99, idempotencyKey: newKey() });
    await runAll();

    const before = (await film(id)).balance;
    expect((await call(`/films/${id}/make`, "ana", { what: "cut", total: 0, idempotencyKey: newKey() })).status).toBe(200);
    await runAll();
    f = await film(id);
    const cut = f.jobs.find((j: { part: string }) => j.part === "cut");
    expect(cut).toMatchObject({ status: "completed", creditsCharged: 0 });
    expect(cut.asset).toMatchObject({ kind: "video", width: 1280, height: 720 });
    expect(cut.asset.durationMs).toBeGreaterThan(14_500);
    expect(f.balance).toBe(before);
    // Any edit makes the finished film out of date.
    expect(f.isCurrent).toBe(true);
    expect((await call(`/films/${id}`, "ana", { captions: false }, "PATCH")).data.isCurrent).toBe(false);
    expect((await call(`/films/${id}`, "ana", { captions: true }, "PATCH")).data.isCurrent).toBe(true);
    expect(await ledgerGap(db, (await openSession(db, people.ana!)).workspaceId)).toBe(0);
    expect((await call("/projects", "ana")).data).toHaveLength(1);

    const zip = unzipSync(new Uint8Array(await (await raw(`/films/${id}/export`, "ana")).arrayBuffer()));
    expect(Object.keys(zip)).toEqual(expect.arrayContaining(["script.md", "subtitles.srt", "Sample film.mp4", "sound/Music.mp3", "sound/Voice 01.mp3"]));
    expect(strFromU8(zip["subtitles.srt"]!)).toContain("Sample line number 1.");
  }, 120_000);

  test("the price must match what was shown, and a double press spends once", async () => {
    const id = await start();
    expect(await call(`/films/${id}/make`, "ana", { what: "frames", shotIds: ["s1"], total: 0, idempotencyKey: newKey() })).toMatchObject({ status: 409 });
    expect((await film(id)).jobs).toEqual([]);
    const idempotencyKey = newKey();
    for (let i = 0; i < 2; i++) await call(`/films/${id}/make`, "ana", { what: "frames", shotIds: ["s1"], total: 1, idempotencyKey });
    expect((await film(id)).jobs).toHaveLength(1);
    expect((await film(id)).balance).toBe(24);
  });

  test("a film is not cut until every shot has a picture", async () => {
    const id = await start();
    expect(await call(`/films/${id}/make`, "ana", { what: "cut", total: 0, idempotencyKey: newKey() })).toMatchObject({ status: 400, error: "Every shot needs a picture or a clip first." });
  });

  test("shots can be edited, reordered, left out and redone on their own", async () => {
    const id = await start();
    const { shots } = (await film(id)).content;
    const edited = [shots[2], { ...shots[0], action: "The kiln door opens", include: false }, shots[1]];
    const saved = await call(`/films/${id}`, "ana", { shots: edited, title: "The cup" }, "PATCH");
    expect(saved.data.content.shots.map((s: Shot) => s.id)).toEqual(["s3", "s1", "s2"]);
    expect(saved.data.title).toBe("The cup");
    await call(`/films/${id}/make`, "ana", { what: "frames", shotIds: ["s1", "s2"], total: 5, idempotencyKey: newKey() });
    expect((await film(id)).jobs.map((j: { part: string }) => j.part)).toEqual(["frame:s2"]);
    expect((await call(`/films/${id}`, "ana", { shots: [shots[0], shots[0]] }, "PATCH")).status).toBe(400);
    expect((await call(`/films/${id}`, "ana", { shots: [] }, "PATCH")).status).toBe(400);
  });

  test("another customer cannot see, change, spend on or download it", async () => {
    const id = await start();
    expect((await call(`/films/${id}`, "ben")).status).toBe(404);
    expect((await call(`/films/${id}`, "ben", { title: "Mine" }, "PATCH")).status).toBe(404);
    expect((await call(`/films/${id}/make`, "ben", { what: "frames", shotIds: ["s1"], total: 9, idempotencyKey: newKey() })).status).toBe(404);
    expect((await call(`/films/${id}/export`, "ben")).status).toBe(404);
    expect((await call(`/films/${id}`, "ben", undefined, "DELETE")).status).toBe(404);
    expect((await call("/films", "ben")).data).toEqual([]);
  });

  test("deleting a film keeps what was made", async () => {
    const id = await start();
    await call(`/films/${id}/make`, "ana", { what: "frames", shotIds: ["s1"], total: 1, idempotencyKey: newKey() });
    await runAll();
    expect((await call(`/films/${id}`, "ana", undefined, "DELETE")).status).toBe(200);
    expect((await call("/assets", "ana")).data).toHaveLength(1);
  });

  test("music from someone else's library cannot be slipped in", async () => {
    const id = await start("ben");
    await call(`/films/${id}/make`, "ben", { what: "frames", shotIds: ["s1", "s2", "s3"], total: 9, idempotencyKey: newKey() });
    await call("/sound", "ana", { use: "music", text: "Slow piano", durationSec: 15, idempotencyKey: newKey() });
    await runAll();
    const theirs = (await call("/assets?kind=audio", "ana")).data[0].id;
    await call(`/films/${id}`, "ben", { music: { prompt: "x", assetId: theirs, volume: 0.5 } }, "PATCH");
    expect((await call(`/films/${id}/make`, "ben", { what: "cut", total: 0, idempotencyKey: newKey() })).status).toBe(404);
  });

  test("a saved character goes into the shots and speaks in their own voice", async () => {
    const who = (await call("/characters", "ana", { name: "Asha", identity: "invented", appearance: "Short silver hair", voice: "Leda" })).data.id;
    const id = await start("ana", { characterIds: [who] });
    const f = await film(id);
    expect(f.content.shots[0].characterIds).toEqual([who]);
    await call(`/films/${id}`, "ana", { shots: f.content.shots.map((s: Shot) => ({ ...s, speaker: who })) }, "PATCH");
    await call(`/films/${id}/make`, "ana", { what: "frames", shotIds: ["s1"], total: 5, idempotencyKey: newKey() });
    await call(`/films/${id}/make`, "ana", { what: "lines", shotIds: ["s1"], total: 5, idempotencyKey: newKey() });
    const rows = await db.select().from(schema.jobs);
    expect((rows.find((r) => r.kind === "image")!.input as unknown as JobInput).sent).toContain("Short silver hair");
    expect((rows.find((r) => r.kind === "audio")!.input as unknown as JobInput).sound!.voices).toEqual(["Leda"]);
    await call(`/characters/${who}`, "ana", undefined, "DELETE");
    expect((await call(`/films/${id}`, "ana")).status).toBe(200);
  });
});

describe("what a shot is made of", () => {
  const shot = (over: Partial<Shot> = {}): Shot => ({ id: "s1", scene: "", title: "One", action: "A boat leaves", camera: "Wide shot", light: "Dawn", line: "Off we go.", speaker: "", seconds: 5, characterIds: [], include: true, frame: null, take: null, ...over });
  const job = (part: string, id: string, over: Partial<FilmJob> = {}): FilmJob => ({ id: `j-${id}`, part, status: "completed", prompt: "", error: null, sound: null, asset: { id, kind: "image", durationMs: null }, ...over });
  const content = (shots: Shot[], over: Partial<FilmContent> = {}): FilmContent => ({ idea: "", logline: "", style: "travel", look: "Blue and gold", aspect: "16:9", quality: "standard", language: "English", voice: "Kore", music: { prompt: "", assetId: null, volume: 0.3 }, captions: true, keepSound: false, shots, ...over });

  test("the newest is used unless another is picked", () => {
    const jobs = [job("take:s1", "t2"), job("take:s1", "t1"), job("frame:s1", "f1")];
    expect(shotState(shot(), jobs, "Kore").take?.id).toBe("t2");
    expect(shotState(shot({ take: "t1" }), jobs, "Kore").take?.id).toBe("t1");
    expect(shotState(shot({ take: "gone" }), jobs, "Kore").take?.id).toBe("t2");
  });

  test("a recorded line stops counting when its words or voice change", () => {
    const jobs = [job("line:s1", "v", { prompt: "Off we go.", sound: { voices: ["Kore"] }, asset: { id: "v", kind: "audio", durationMs: 7000 } })];
    expect(shotState(shot(), jobs, "Kore").line?.id).toBe("v");
    expect(shotState(shot({ line: "Off we sail." }), jobs, "Kore").line).toBeNull();
    expect(shotState(shot(), jobs, "Puck").line).toBeNull();
    expect(shotState(shot(), jobs, "Kore").seconds).toBeCloseTo(7.35);
  });

  test("the cut follows the order, skips what is left out and lines the voice up", () => {
    const shots = [shot({ id: "s2", line: "" }), shot({ id: "s3", include: false }), shot()];
    const jobs = [job("take:s2", "t2", { asset: { id: "t2", kind: "video", durationMs: 5200 } }), job("frame:s1", "f1"), job("line:s1", "v", { prompt: "Off we go.", sound: { voices: ["Kore"] }, asset: { id: "v", kind: "audio", durationMs: 2000 } }), job("music", "m")];
    expect(buildCut(content(shots), jobs, {})).toEqual({ clips: [{ assetId: "t2", seconds: 5.2, caption: "" }, { assetId: "f1", seconds: 5, caption: "Off we go." }], voice: [{ assetId: "v", atSec: 5.2 }], music: { assetId: "m", volume: 0.3 }, keepSound: false, captions: true });
    expect(buildCut(content(shots, { music: { prompt: "", assetId: null, volume: 0 } }), jobs, {})?.music).toBeNull();
    expect(buildCut(content([shot({ id: "s9" })]), jobs, {})).toBeNull();
    expect(buildCut(content([shot({ include: false })]), jobs, {})).toBeNull();
  });

  test("every shot is told the shared look, and a clip starts from its still", () => {
    const c = content([shot()]);
    expect(frameOrder(c, shot(), []).sent).toMatch(/^A boat leaves\. Wide shot\. Dawn\. Travel film\. .*Blue and gold\. One film still\./);
    expect(takeOrder(c, shot(), [], "f1")).toMatchObject({ references: ["f1"], durationSec: 5, part: "take:s1" });
    expect(takeOrder(c, shot(), [], null).references).toEqual([]);
  });
});

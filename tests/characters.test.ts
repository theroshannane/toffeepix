import sharp from "sharp";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createApi } from "@/server/api/app";
import { describe as inWords, direct, type Character } from "@/server/characters";
import { schema, type Db } from "@/server/db/client";
import type { JobInput } from "@/server/jobs";
import type { User } from "@/server/session";
import { freshDb } from "./helpers";

const ORIGIN = "http://localhost:3040";
let db: Db;
let people: Record<string, User>;
let key = 0;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function call(path: string, as: string, json?: unknown, method?: string, form?: FormData): Promise<{ status: number; data: any }> {
  const app = createApi({ db: async () => db, user: async (headers) => people[headers.get("x-test-user") ?? ""] ?? null });
  const res = await app.request(`/api/v1${path}`, { method: method ?? (json !== undefined || form ? "POST" : "GET"), body: form ?? (json !== undefined ? JSON.stringify(json) : undefined), headers: { origin: ORIGIN, "x-test-user": as, ...(json !== undefined ? { "content-type": "application/json" } : {}) } });
  return { status: res.status, data: (await res.json() as { data?: unknown }).data };
}
async function picture(as: string): Promise<string> {
  const form = new FormData();
  const art = await sharp({ create: { width: 400, height: 500, channels: 3, background: "#26e" } }).composite([{ input: Buffer.from('<svg width="200" height="200"><circle cx="100" cy="100" r="90" fill="white"/></svg>') }]).png().toBuffer();
  form.set("file", new File([new Uint8Array(art)], "face.png", { type: "image/png" }));
  return (await call("/assets", as, undefined, "POST", form)).data.id;
}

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

describe("characters", () => {
  test("can be made, changed and deleted", async () => {
    const face = await picture("ana");
    const { status, data } = await call("/characters", "ana", { name: "Asha", identity: "invented", appearance: "Tall, short grey hair", references: [face], voice: "Kore" });
    expect(status).toBe(201);
    expect((await call("/characters", "ana")).data).toMatchObject([{ name: "Asha", references: [face], voice: "Kore", consentAt: null }]);
    expect((await call(`/characters/${data.id}`, "ana", { name: "Asha R", identity: "invented" }, "PUT")).status).toBe(200);
    expect((await call(`/characters/${data.id}`, "ana")).data).toMatchObject({ name: "Asha R", references: [], jobs: [] });
    expect((await call(`/characters/${data.id}`, "ana", undefined, "DELETE")).status).toBe(200);
    expect((await call("/characters", "ana")).data).toEqual([]);
  });

  test("a real person needs a recorded yes, and it is not asked for twice", async () => {
    expect((await call("/characters", "ana", { name: "Dev", identity: "agreed" })).status).toBe(400);
    expect((await call("/characters", "ana", { name: "Ana", identity: "me" })).status).toBe(400);
    const { data } = await call("/characters", "ana", { name: "Dev", identity: "agreed", consent: true });
    const first = (await call(`/characters/${data.id}`, "ana")).data.consentAt;
    expect(first).toBeTruthy();
    expect((await call(`/characters/${data.id}`, "ana", { name: "Dev S", identity: "agreed" }, "PUT")).status).toBe(200);
    expect((await call(`/characters/${data.id}`, "ana")).data.consentAt).toBe(first);
    expect((await db.select().from(schema.auditLogs)).filter((l) => l.action === "character.consent")).toHaveLength(1);
    // Turning a made-up character into a real person needs the yes again.
    const made = (await call("/characters", "ana", { name: "Zed", identity: "invented" })).data.id;
    expect((await call(`/characters/${made}`, "ana", { name: "Zed", identity: "agreed" }, "PUT")).status).toBe(400);
  });

  test("another customer cannot see, use or change them", async () => {
    const face = await picture("ana");
    const { id } = (await call("/characters", "ana", { name: "Asha", identity: "invented" })).data;
    expect((await call("/characters", "ben")).data).toEqual([]);
    expect((await call(`/characters/${id}`, "ben")).status).toBe(404);
    expect((await call(`/characters/${id}`, "ben", { name: "Mine", identity: "invented" }, "PUT")).status).toBe(404);
    expect((await call(`/characters/${id}`, "ben", undefined, "DELETE")).status).toBe(404);
    expect((await call("/characters", "ben", { name: "Copy", identity: "invented", references: [face] })).status).toBe(404);
    expect((await call("/jobs", "ben", { kind: "image", quality: "standard", aspect: "1:1", prompt: "At the beach", characterIds: [id], idempotencyKey: `char-key-${++key}` })).status).toBe(404);
  });

  test("their pictures and looks go with the request, and the work is remembered", async () => {
    const face = await picture("ana");
    const { id } = (await call("/characters", "ana", { name: "Asha", identity: "invented", appearance: "Short grey hair", references: [face] })).data;
    const job = (await call("/jobs", "ana", { kind: "image", quality: "standard", aspect: "1:1", prompt: "At the beach", characterIds: [id], idempotencyKey: `char-key-${++key}` })).data[0];
    expect(job).toMatchObject({ prompt: "At the beach", references: [face], characterIds: [id] });
    const [row] = await db.select().from(schema.jobs);
    const input = row!.input as unknown as JobInput;
    expect(input.sent).toContain("At the beach");
    expect(input.sent).toContain("Reference picture 1 shows Asha. Asha: Short grey hair.");
    expect((await call(`/characters/${id}`, "ana")).data.jobs).toHaveLength(1);
  });

  test("a deleted picture is left out, not an error", async () => {
    const face = await picture("ana");
    const { id } = (await call("/characters", "ana", { name: "Asha", identity: "invented", references: [face] })).data;
    await call(`/assets/${face}`, "ana", undefined, "DELETE");
    expect((await call(`/characters/${id}`, "ana")).data.references).toEqual([]);
    expect((await call("/jobs", "ana", { kind: "image", quality: "standard", aspect: "1:1", prompt: "At the beach", characterIds: [id], idempotencyKey: `char-key-${++key}` })).status).toBe(201);
  });
});

describe("directing the cast", () => {
  const person = (name: string, references: string[], over: Partial<Character> = {}) => ({ name, references, appearance: "", clothing: "", manner: "", ...over }) as Character;

  test("two people share the four pictures", () => {
    const { references, sent } = direct("On a boat", [person("Asha", ["a1", "a2", "a3"]), person("Ben", ["b1", "b2"])], [], "image");
    expect(references).toEqual(["a1", "a2", "b1", "b2"]);
    expect(sent).toContain("Reference pictures 1 to 2 show Asha.");
    expect(sent).toContain("Reference pictures 3 to 4 show Ben.");
  });

  test("the person's own picture is kept alongside", () => {
    expect(direct("x", [person("Asha", ["a1", "a2", "a3", "a4"])], ["mine"], "image").references).toEqual(["a1", "a2", "a3", "mine"]);
  });

  test("a video opens on one picture", () => {
    expect(direct("x", [person("Asha", ["a1", "a2"])], [], "video").references).toEqual(["a1"]);
    const own = direct("x", [person("Asha", ["a1"])], ["frame"], "video");
    expect(own.references).toEqual(["frame"]);
    expect(own.sent).not.toContain("Reference picture");
  });

  test("someone with no pictures is described in words", () => {
    const { references, sent } = direct("On a boat", [person("Asha", [], { appearance: "Short grey hair", clothing: "wearing a red coat", manner: "Smiles easily" })], [], "image");
    expect(references).toEqual([]);
    expect(sent).toBe("On a boat\n\nAsha: Short grey hair. Wearing a red coat, unless told otherwise. Smiles easily.");
    expect(inWords(person("x", []))).toBe("");
  });

  test("no cast, no change", () => expect(direct("x", [], ["r"], "image")).toEqual({ references: ["r"] }));
});

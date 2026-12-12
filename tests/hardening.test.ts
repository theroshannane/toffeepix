import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createApi } from "@/server/api/app";
import { mayJoin } from "@/server/auth";
import { schema, type Db } from "@/server/db/client";
import { env } from "@/server/env";
import { filePath } from "@/server/storage";
import { freshDb } from "./helpers";

const ORIGIN = "http://localhost:3040";

describe("joining", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.stubEnv("INVITE_CODE", "guest");
    vi.stubEnv("OWNER_CODE", "owner");
    vi.stubEnv("ADMIN_EMAILS", "boss@example.test");
  });

  test("a guest needs the invite code", () => {
    expect(mayJoin("ana@example.test", " guest ")).toBe(true);
    expect(mayJoin("ana@example.test", "owner")).toBe(false);
    expect(mayJoin("ana@example.test", "")).toBe(false);
  });

  test("a guest cannot claim the owner's address", () => {
    expect(mayJoin("boss@example.test", "guest")).toBe(false);
    expect(mayJoin(" BOSS@Example.test ", "guest")).toBe(false);
    expect(mayJoin("boss@example.test", "owner")).toBe(true);
  });

  test("with no codes set, guests may join but the owner's address stays shut", () => {
    vi.stubEnv("INVITE_CODE", "");
    vi.stubEnv("OWNER_CODE", "");
    expect(mayJoin("ana@example.test", "")).toBe(true);
    expect(mayJoin("boss@example.test", "")).toBe(false);
  });
});

describe("files", () => {
  let db: Db;
  const send = (url: string, init: RequestInit = {}) => createApi({ db: async () => db, user: async () => ({ id: userId, name: "Ana", email: "ana@example.test" }) })
    .request(`/api/v1${url}`, { ...init, headers: { origin: ORIGIN, ...init.headers } });
  let userId: string;

  beforeEach(async () => {
    vi.unstubAllEnvs();
    db = await freshDb();
    vi.stubEnv("APP_URL", ORIGIN);
    const [row] = await db.insert(schema.users).values({ name: "Ana", email: "ana@example.test" }).returning();
    userId = row!.id;
  });

  async function upload(): Promise<string> {
    const form = new FormData();
    form.set("file", new File([new Uint8Array(await sharp({ create: { width: 900, height: 600, channels: 3, background: "#26e" } }).png().toBuffer())], "blue.png", { type: "image/png" }));
    const res = await send("/assets", { method: "POST", body: form });
    return ((await res.json()) as { data: { id: string } }).data.id;
  }

  test("a small version is made once and kept", async () => {
    const id = await upload();
    const [first, second] = [await send(`/assets/${id}/file?w=320`), await send(`/assets/${id}/file?w=320`)];
    expect(first.headers.get("content-type")).toBe("image/webp");
    expect(Buffer.from(await first.arrayBuffer()).equals(Buffer.from(await second.arrayBuffer()))).toBe(true);
    const [asset] = await db.select().from(schema.assets);
    expect(existsSync(filePath(asset!.storageKey.replace(".png", "-w320.webp")))).toBe(true);
  });

  test("deleting a file frees the disk at once", async () => {
    const id = await upload();
    await send(`/assets/${id}/file?w=320`);
    const [asset] = await db.select().from(schema.assets);
    const folder = path.dirname(filePath(asset!.storageKey));
    expect(await readdir(folder)).toHaveLength(2);
    expect((await send(`/assets/${id}`, { method: "DELETE" })).status).toBe(200);
    expect(await readdir(folder)).toEqual([]);
    expect((await send(`/assets/${id}/file`)).status).toBe(404);
  });

  test("a huge request body is refused before it is read", async () => {
    const res = await send("/projects", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "x".repeat(2_000_000) }) });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: "INVALID", error: "Too big" });
  });

  test("files are stored where the settings say", () => expect(filePath("a/b.png").startsWith(path.resolve(env.assetsDir))).toBe(true));
});

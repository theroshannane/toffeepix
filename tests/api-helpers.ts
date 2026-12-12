import sharp from "sharp";
import { vi } from "vitest";
import { createApi } from "@/server/api/app";
import { schema, type Db } from "@/server/db/client";
import { advance, claim } from "@/server/jobs";
import type { User } from "@/server/session";
import { due, freshDb } from "./helpers";

export const ORIGIN = "http://localhost:3040";
export interface Call { as?: string; method?: string; json?: unknown; form?: FormData; headers?: Record<string, string> }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface Reply { status: number; data: any; code?: string; error?: string }

let n = 0;
let key = 0;
export const newKey = (): string => `test-key-${++key}`;

export const picture = (w = 900, h = 600, color = "#3b82f6"): Promise<Buffer> =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${color}"/><circle cx="${w / 3}" cy="${h / 2}" r="${h / 4}" fill="#fff"/><rect x="${w * 0.6}" y="${h * 0.2}" width="${w * 0.2}" height="${h * 0.5}" fill="#111"/></svg>`)).png().toBuffer();

/** A fresh app with two people in it, each in their own workspace. */
export async function startApp() {
  vi.unstubAllEnvs();
  const db: Db = await freshDb();
  vi.stubEnv("APP_URL", ORIGIN);
  const people: Record<string, User> = {};
  const addUser = async (name: string): Promise<User> => {
    const [row] = await db.insert(schema.users).values({ name, email: `${name}-${++n}@example.test` }).returning();
    people[name] = { id: row!.id, name, email: row!.email };
    return people[name];
  };
  await addUser("ana");
  await addUser("ben");
  const api = createApi({ db: async () => db, user: async (headers) => people[headers.get("x-test-user") ?? ""] ?? null });

  const raw = async (path: string, { as, method, json, form, headers }: Call = {}): Promise<Response> => api.request(`/api/v1${path}`, {
    method: method ?? (json !== undefined || form ? "POST" : "GET"), body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
    headers: { origin: ORIGIN, ...(as ? { "x-test-user": as } : {}), ...(json !== undefined ? { "content-type": "application/json" } : {}), ...headers },
  });
  const call = async (path: string, opts: Call = {}): Promise<Reply> => {
    const res = await raw(path, opts);
    const parsed = await res.json() as { data?: unknown; code?: string; error?: string };
    return { status: res.status, data: parsed.data, code: parsed.code, error: parsed.error };
  };
  const upload = async (as: string, bytes: Buffer, name = "file.png", extra: Record<string, string> = {}): Promise<Reply> => {
    const form = new FormData();
    form.set("file", new File([new Uint8Array(bytes)], name));
    for (const [k, v] of Object.entries(extra)) form.set(k, v);
    return call("/assets", { as, form });
  };
  const runAll = async (rounds = 3): Promise<void> => { for (let i = 0; i < rounds; i++) { await due(db); for (const job of await claim(db, 30)) await advance(db, job); } };
  return { db, people, addUser, raw, call, upload, runAll };
}
export type TestApp = Awaited<ReturnType<typeof startApp>>;

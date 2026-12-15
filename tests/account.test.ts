import { generateKeyPairSync } from "node:crypto";
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { jwtVerify } from "jose";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createAuth } from "@/server/auth";
import { schema, type Db } from "@/server/db/client";
import { sendMail } from "@/server/mail";
import { fulfil } from "@/server/payments";
import { filePath, putFile } from "@/server/storage";
import { freshDb, person } from "./helpers";

const ORIGIN = "http://localhost:3040";
const HOOK = "https://mail.example.test/hook";
const PASSWORD = "a-long-test-password";
let db: Db;
let sent: { to: string; subject: string; link: string }[];
let hookStatus: number;

const auth = () => createAuth(db).handler;
async function post(path: string, json: unknown, cookie = ""): Promise<Response> {
  return auth()(new Request(`${ORIGIN}/api/auth${path}`, { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify(json) }));
}
const cookieOf = (res: Response) => res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
async function join(email: string): Promise<string> {
  const res = await post("/sign-up/email", { name: "Ana", email, password: PASSWORD });
  expect(res.status).toBe(200);
  return cookieOf(res);
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 60));

beforeEach(async () => {
  vi.unstubAllEnvs();
  db = await freshDb();
  sent = [];
  hookStatus = 200;
  vi.stubEnv("APP_URL", ORIGIN);
  vi.stubEnv("INVITE_CODE", "");
  vi.stubEnv("ADMIN_EMAILS", "");
  vi.stubEnv("MAIL_WEBHOOK_URL", HOOK);
  vi.stubEnv("MAIL_TOKEN", "mail-secret");
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    expect(url).toBe(HOOK);
    expect(new Headers(init.headers).get("x-mail-token")).toBe("mail-secret");
    sent.push(JSON.parse(String(init.body)));
    return new Response("{}", { status: hookStatus });
  }));
});
afterEach(() => vi.unstubAllGlobals());

describe("forgotten password", () => {
  test("a link is emailed, works once, and signs out other devices", async () => {
    await join("ana@example.test");
    expect((await post("/request-password-reset", { email: "ana@example.test" })).status).toBe(200);
    await settle();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: "ana@example.test" });
    const link = new URL(sent[0]!.link);
    expect(`${link.origin}${link.pathname}`).toBe(`${ORIGIN}/reset`);
    const token = link.searchParams.get("token");
    expect((await post("/reset-password", { newPassword: "another-long-password", token })).status).toBe(200);
    expect(await db.select().from(schema.sessions)).toHaveLength(0);
    expect((await post("/sign-in/email", { email: "ana@example.test", password: PASSWORD })).status).toBe(401);
    expect((await post("/sign-in/email", { email: "ana@example.test", password: "another-long-password" })).status).toBe(200);
    expect((await post("/reset-password", { newPassword: "third-long-password", token })).status).toBe(400);
  });

  test("using the emailed link proves the address, so Google or GitHub can join the account later", async () => {
    await join("ana@example.test");
    const verified = async () => (await db.select({ v: schema.users.emailVerified }).from(schema.users).where(eq(schema.users.email, "ana@example.test")))[0]?.v;
    expect(await verified()).toBe(false);
    await post("/request-password-reset", { email: "ana@example.test" });
    await settle();
    expect(await verified()).toBe(false);
    const token = new URL(sent[0]!.link).searchParams.get("token");
    expect((await post("/reset-password", { newPassword: "another-long-password", token })).status).toBe(200);
    expect(await verified()).toBe(true);
  });

  test("an address nobody uses gets the same answer and no email", async () => {
    await join("ana@example.test");
    const [real, unknown] = [await post("/request-password-reset", { email: "ana@example.test" }), await post("/request-password-reset", { email: "nobody@example.test" })];
    await settle();
    expect(await real.json()).toEqual(await unknown.json());
    expect(sent).toHaveLength(1);
  });

  test("one address gets at most three emails an hour", async () => {
    await join("ana@example.test");
    for (let i = 0; i < 5; i++) await post("/request-password-reset", { email: "ana@example.test" });
    await settle();
    expect(sent).toHaveLength(3);
  });

  test("a mail problem does not break the page or name the address", async () => {
    await join("ana@example.test");
    hookStatus = 500;
    expect((await post("/request-password-reset", { email: "ana@example.test" })).status).toBe(200);
    await settle();
    vi.stubEnv("MAIL_WEBHOOK_URL", "");
    await expect(sendMail({ to: "ana@example.test", kind: "reset", link: `${ORIGIN}/reset?token=x` })).rejects.toThrow("not connected");
  });
});

describe("deleting an account", () => {
  async function withFile(email: string) {
    const cookie = await join(email);
    const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email));
    const [workspace] = await db.insert(schema.workspaces).values({ name: "Ana's studio", personalOwnerId: user!.id }).returning();
    await db.insert(schema.workspaceMembers).values({ workspaceId: workspace!.id, userId: user!.id, role: "owner" });
    const storageKey = `${workspace!.id}/a.jpg`;
    await putFile(storageKey, Buffer.from("x"));
    await db.insert(schema.assets).values({ workspaceId: workspace!.id, source: "upload", kind: "image", mime: "image/jpeg", bytes: 1, storageKey });
    return { cookie, workspaceId: workspace!.id, storageKey };
  }

  test("takes the password, then removes the account, its work and its files", async () => {
    const { cookie, storageKey, workspaceId } = await withFile("ana@example.test");
    await db.insert(schema.payments).values({ workspaceId, sku: "pack-200", amountMinor: 44900, currency: "INR", providerOrderId: "order_1", status: "paid" });
    expect((await post("/delete-user", {}, cookie)).status).toBe(400);
    expect((await post("/delete-user", { password: "not-the-password" }, cookie)).status).toBe(400);
    expect(existsSync(filePath(storageKey))).toBe(true);
    expect((await post("/delete-user", { password: PASSWORD }, cookie)).status).toBe(200);
    expect(await db.select().from(schema.users)).toHaveLength(0);
    expect(await db.select().from(schema.workspaces)).toHaveLength(0);
    expect(await db.select().from(schema.assets)).toHaveLength(0);
    expect(existsSync(filePath(storageKey))).toBe(false);
    expect(await db.select().from(schema.payments)).toMatchObject([{ workspaceId: null, status: "paid" }]);
  });

  test("leaves other people's work alone", async () => {
    const other = await withFile("ben@example.test");
    const { cookie } = await withFile("ana@example.test");
    await post("/delete-user", { password: PASSWORD }, cookie);
    expect(await db.select().from(schema.assets)).toMatchObject([{ workspaceId: other.workspaceId }]);
    expect(existsSync(filePath(other.storageKey))).toBe(true);
  });

  test("the owner's account stays", async () => {
    const { cookie } = await withFile("boss@example.test");
    vi.stubEnv("ADMIN_EMAILS", "boss@example.test");
    expect((await post("/delete-user", { password: PASSWORD }, cookie)).status).toBe(403);
    expect(await db.select().from(schema.users)).toHaveLength(1);
  });

  test("a payment that lands after the account is gone is recorded, not lost", async () => {
    const who = await person(db, 0);
    await db.insert(schema.payments).values({ workspaceId: who.workspaceId, sku: "pack-200", amountMinor: 44900, currency: "INR", providerOrderId: "order_2" });
    await db.delete(schema.users).where(eq(schema.users.id, who.userId));
    await fulfil(db, "order_2", "pay_2");
    expect(await db.select().from(schema.payments)).toMatchObject([{ status: "paid", providerPaymentId: "pay_2", workspaceId: null }]);
    expect((await db.select().from(schema.auditLogs)).map((l) => l.action)).toContain("payment.no_account");
  });
});

describe("joining through a team invite", () => {
  async function signUp(email: string, headers: Record<string, string>): Promise<number> {
    const res = await auth()(new Request(`${ORIGIN}/api/auth/sign-up/email`, { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json", ...headers }, body: JSON.stringify({ name: "Ben", email, password: PASSWORD }) }));
    return res.status;
  }
  async function teamInvite(): Promise<string> {
    const { newToken } = await import("@/server/tokens");
    const owner = await person(db);
    const { token, hash } = newToken();
    await db.insert(schema.invites).values({ workspaceId: owner.workspaceId, role: "member", tokenHash: hash, createdBy: owner.userId, expiresAt: new Date(Date.now() + 86_400_000) });
    return token;
  }

  test("an open team invite stands in for the preview code", async () => {
    vi.stubEnv("INVITE_CODE", "preview-code");
    expect(await signUp("ben@example.test", {})).toBe(403);
    expect(await signUp("ben@example.test", { "x-team-invite": "x".repeat(30) })).toBe(403);
    expect(await signUp("ben@example.test", { "x-team-invite": await teamInvite() })).toBe(200);
  });

  test("with no preview code anyone may join, but only a few accounts a day from one address", async () => {
    vi.stubEnv("INVITE_CODE", "");
    const from = { "x-forwarded-for": "203.0.113.9" };
    for (let i = 1; i <= 5; i++) expect(await signUp(`new${i}@example.test`, from), `account ${i}`).toBe(200);
    expect(await signUp("new6@example.test", from)).toBe(429);
    expect(await signUp("other@example.test", { "x-forwarded-for": "198.51.100.4" })).toBe(200);
  });

  test("a Google or Apple sign-in makes a new account only when sign-ups are open, or for the owner", async () => {
    const { mayJoinWithProvider } = await import("@/server/auth");
    vi.stubEnv("ADMIN_EMAILS", "boss@example.test");
    vi.stubEnv("INVITE_CODE", "preview-code");
    expect(mayJoinWithProvider("guest@example.test")).toBe(false);
    expect(mayJoinWithProvider("Boss@Example.test")).toBe(true);
    vi.stubEnv("INVITE_CODE", "");
    expect(mayJoinWithProvider("guest@example.test")).toBe(true);
  });

  test("Google sign-in is on only when both halves of its key are set", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "id.apps.googleusercontent.com");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    expect(Object.keys(createAuth(db).options.socialProviders ?? {})).toEqual([]);
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
    expect(Object.keys(createAuth(db).options.socialProviders ?? {})).toEqual(["google"]);
  });

  test("GitHub sign-in is on only when both halves of its key are set, and buttons follow the same settings", async () => {
    const { env } = await import("@/server/env");
    vi.stubEnv("GOOGLE_CLIENT_ID", "id.apps.googleusercontent.com");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
    vi.stubEnv("GITHUB_CLIENT_ID", "Iv1.abc");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "");
    expect(Object.keys(createAuth(db).options.socialProviders ?? {})).toEqual(["google"]);
    expect(env.socialLogins).toEqual(["google"]);
    vi.stubEnv("GITHUB_CLIENT_SECRET", "secret");
    expect(Object.keys(createAuth(db).options.socialProviders ?? {})).toEqual(["google", "github"]);
    expect(env.socialLogins).toEqual(["google", "github"]);
  });

  test("Apple sign-in is on only when all four of its settings are set, and trusts Apple's return post", async () => {
    const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    vi.stubEnv("APPLE_CLIENT_ID", "com.example.web");
    vi.stubEnv("APPLE_TEAM_ID", "TEAM123456");
    vi.stubEnv("APPLE_KEY_ID", "KEY1234567");
    vi.stubEnv("APPLE_PRIVATE_KEY", "");
    expect(Object.keys(createAuth(db).options.socialProviders ?? {})).toEqual([]);
    vi.stubEnv("APPLE_PRIVATE_KEY", privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n"));
    const options = createAuth(db).options;
    expect(Object.keys(options.socialProviders ?? {})).toEqual(["apple"]);
    expect(options.trustedOrigins).toContain("https://appleid.apple.com");
    expect(String((options.socialProviders as { apple: { clientSecret: string } }).apple.clientSecret).split(".")).toHaveLength(3);
  });

  test("Apple's client secret is an ES256 token for the Services ID that Apple can check", async () => {
    const { appleClientSecret, applePem } = await import("@/server/apple-secret");
    const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    const body = pem.split("\n").filter((line) => line && !line.startsWith("-----")).join("");
    expect(applePem(body)).toBe(pem);
    const now = Date.UTC(2026, 11, 13);
    const token = appleClientSecret({ teamId: "TEAM123456", keyId: "KEY1234567", clientId: "com.example.web", privateKey: body }, now);
    const { payload, protectedHeader } = await jwtVerify(token, publicKey, { issuer: "TEAM123456", audience: "https://appleid.apple.com", subject: "com.example.web", currentDate: new Date(now) });
    expect(protectedHeader).toEqual({ alg: "ES256", kid: "KEY1234567" });
    expect(payload.exp! - payload.iat!).toBeLessThanOrEqual(15_777_000);
  });

  test("never lets in the owner's address", async () => {
    vi.stubEnv("INVITE_CODE", "preview-code");
    vi.stubEnv("ADMIN_EMAILS", "boss@example.test");
    expect(await signUp("boss@example.test", { "x-team-invite": await teamInvite() })).toBe(403);
  });
});

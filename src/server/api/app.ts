import { createHash, timingSafeEqual } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { schema, type Db } from "../db/client";
import { env } from "../env";
import { AppError } from "../errors";
import { verifyFalWebhook } from "../fal-webhook";
import { wake } from "../jobs";
import { limit } from "../ops";
import { handleWebhook } from "../payments";
import { oldestWaiting, ownerReport } from "../report";
import { guestSession, openSession, spaceFrom, type Session, type User } from "../session";
import { isSignatureValid } from "../storage";
import { idParam, type ApiEnv } from "./base";
import { serveFile } from "./files";
import { money } from "./money";
import { casting } from "./cast";
import { kit } from "./kit";
import { cinema } from "./films";
import { planning } from "./planning";
import { sound } from "./sound";
import { work } from "./work";
import { places } from "./worlds";
import { studio } from "./designs";
import { automate } from "./automate";
import { openReview, sharing } from "./review";
import { team } from "./team";
import { gallery } from "./gallery";
import { memory } from "./memory";
import { developers } from "./developers";
import { mcpRoutes } from "./mcp";
import { keyIn, openKey, triesKey } from "../keys";
import { inTestMode } from "../test-mode";

export interface ApiDeps { db: () => Promise<Db>; user: (headers: Headers) => Promise<User | null> }

const PER_MINUTE = 600;
const KEY_PER_MINUTE = 120;
const digest = (text: string) => createHash("sha256").update(text).digest();

const BASE = "/api/v1";
/** What someone who may only look can still do. */
const LOOKER_MAY = [/^\/team\/switch$/, /^\/teams$/, /^\/invites\/[^/]+\/accept$/, /^\/team\/members\/me$/, /^\/mcp$/];
/** What a developer key may never do: people, money, other keys and the owner's pages stay behind a sign-in. */
const KEYS_MAY_NOT = /^\/(team|teams|invites|billing|developers|admin|memory)(\/|$)/;
/** What a visitor without an account may read: the catalogue, prices, and their own (empty) lists. */
const GUEST_READS = /^\/(me|models|looks|agents|templates|workflows|projects|assets|jobs|brands|characters|products|designs|worlds|films|plans|runs|usage)$|^\/templates\/[^/]+$/;
/** Price checks change nothing, so a visitor may ask them too. */
const GUEST_PRICES = /^\/(estimate|edits\/price|workflows\/price|sound\/estimate)$/;
export const guestMay = (method: string, path: string): boolean => (method === "GET" || method === "HEAD" ? GUEST_READS.test(path) : method === "POST" && GUEST_PRICES.test(path));
const addressOf = (forwarded: string | undefined): string => forwarded?.split(",")[0]?.trim() || "unknown";

/** What only the people who run a workspace may do. */
const RUNNERS_ONLY = [/^\/billing\/(checkout|confirm)$/];

/** Keeps each person to what their part in the workspace allows. */
export function assertAllowed(who: Pick<Session, "role">, method: string, path: string): void {
  if (method === "GET" || method === "HEAD") return;
  if (who.role === "viewer" && !LOOKER_MAY.some((p) => p.test(path))) throw new AppError("FORBIDDEN", "You can look at this workspace but not change it.");
  if ((who.role === "member" || who.role === "viewer") && RUNNERS_ONLY.some((p) => p.test(path))) throw new AppError("FORBIDDEN", "Only the owner or an admin can do that.");
}

/** Refuses changes sent from another website. */
function assertSameSite(origin: string | undefined): void {
  if (origin !== new URL(env.appUrl).origin) throw new AppError("FORBIDDEN", "This request came from somewhere else");
}

export function createApi({ db, user }: ApiDeps) {
  const app = new Hono<ApiEnv>().basePath(BASE);

  app.onError((error, c) => {
    if (error instanceof AppError) return c.json({ success: false, code: error.code, error: error.message, detail: error.detail }, error.status);
    console.error("request failed", c.req.method, c.req.path, error);
    return c.json({ success: false, code: "INTERNAL", error: "Something went wrong on our side. Try again." }, 500);
  });
  app.notFound((c) => c.json({ success: false, code: "NOT_FOUND", error: "Not found" }, 404));
  app.use(async (c, next) => { c.set("db", await db()); await next(); });

  /* ---------- Open to anyone ---------- */

  app.get("/health", async (c) => {
    const waitingSec = await oldestWaiting(c.var.db);
    return c.json({ success: true, data: { ok: waitingSec < 300, waitingSec } });
  });

  // A short-lived link, so a provider can fetch a reference image.
  app.get("/shared/:id", async (c) => {
    const id = idParam(c);
    if (!isSignatureValid(id, c.req.query("e") ?? "", c.req.query("s") ?? "")) throw new AppError("NOT_FOUND", "Not found");
    const [asset] = await c.var.db.select().from(schema.assets).where(and(eq(schema.assets.id, id), isNull(schema.assets.deletedAt)));
    if (!asset) throw new AppError("NOT_FOUND", "Not found");
    return serveFile({ key: asset.storageKey, mime: asset.mime });
  });

  const small = bodyLimit({ maxSize: 5 * 1024 * 1024, onError: () => { throw new AppError("INVALID", "Too big"); } });

  app.post("/webhooks/fal", small, async (c) => {
    const raw = Buffer.from(await c.req.arrayBuffer());
    if (!(await verifyFalWebhook(c.req.raw.headers, raw).catch(() => false))) throw new AppError("FORBIDDEN", "Not from fal");
    const { request_id: requestId } = JSON.parse(raw.toString()) as { request_id?: string };
    if (requestId) await wake(c.var.db, requestId);
    return c.json({ success: true });
  });

  openReview(app, small);

  app.post("/webhooks/razorpay", small, async (c) => {
    if (!(await handleWebhook(c.var.db, await c.req.text(), c.req.header("x-razorpay-signature") ?? ""))) throw new AppError("FORBIDDEN", "Not from Razorpay");
    return c.json({ success: true });
  });

  app.get("/internal/report", async (c) => {
    const given = /^Bearer (.+)$/.exec(c.req.header("authorization") ?? "")?.[1] ?? "";
    if (!env.reportToken || !timingSafeEqual(digest(given), digest(env.reportToken))) throw new AppError("NOT_FOUND", "Not found");
    return c.json({ success: true, data: await ownerReport(c.var.db, 1) });
  });

  /* ---------- Signed in ---------- */

  // Uploads have their own, bigger limit.
  const notHuge = bodyLimit({ maxSize: 1024 * 1024, onError: () => { throw new AppError("INVALID", "Too big"); } });
  app.use((c, next) => (c.req.path.endsWith("/assets") ? next() : c.req.path.endsWith("/cover") ? small(c, next) : notHuge(c, next)));

  // A developer key. No cookies are read, so another website cannot borrow it.
  app.use(async (c, next) => {
    const header = c.req.header("authorization");
    if (!triesKey(header)) return next();
    const given = keyIn(header);
    const found = given ? await openKey(c.var.db, given) : null;
    if (!found) throw new AppError("UNAUTHENTICATED", "That key is not right, or it has been turned off.");
    const path = c.req.path.slice(BASE.length);
    if (KEYS_MAY_NOT.test(path)) throw new AppError("FORBIDDEN", "A developer key cannot do that. Sign in to the studio instead.");
    await limit(c.var.db, `key:${found.key.id}`, KEY_PER_MINUTE, 60);
    const session = await openSession(c.var.db, found.user, found.key.workspaceId);
    if (session.workspaceId !== found.key.workspaceId) throw new AppError("UNAUTHENTICATED", "The person who made this key is no longer in its workspace.");
    const who: Session = { ...session, role: found.key.readOnly ? "viewer" : session.role, keyId: found.key.id, test: found.key.test };
    assertAllowed(who, c.req.method, path);
    c.set("who", who);
    const started = Date.now();
    try {
      await inTestMode(found.key.test, () => next());
    } finally {
      await c.var.db.insert(schema.apiLogs).values({ workspaceId: who.workspaceId, keyId: found.key.id, method: c.req.method, path: path.slice(0, 200), status: c.res.status, tookMs: Date.now() - started }).catch(() => undefined);
    }
  });

  app.use(async (c, next) => {
    if (c.var.who) return next();
    const person = await user(c.req.raw.headers);
    const path = c.req.path.slice(BASE.length);
    if (!person) {
      if (!guestMay(c.req.method, path)) throw new AppError("UNAUTHENTICATED", "Sign up free to do that.");
      if (c.req.method !== "GET" && c.req.method !== "HEAD") assertSameSite(c.req.header("origin"));
      await limit(c.var.db, `guest:${addressOf(c.req.header("x-forwarded-for"))}`, PER_MINUTE, 60);
      c.set("who", guestSession());
      return next();
    }
    if (c.req.method !== "GET" && c.req.method !== "HEAD") assertSameSite(c.req.header("origin"));
    await limit(c.var.db, `api:${person.id}`, PER_MINUTE, 60);
    const who = await openSession(c.var.db, person, spaceFrom(c.req.header("cookie")));
    assertAllowed(who, c.req.method, path);
    c.set("who", who);
    await next();
  });

  app.route("/", work).route("/", planning).route("/", sound).route("/", casting).route("/", kit).route("/", places).route("/", studio).route("/", automate).route("/", team).route("/", sharing).route("/", gallery).route("/", memory).route("/", developers).route("/", mcpRoutes((path, init) => Promise.resolve(app.request(`${BASE}${path}`, init)))).route("/", cinema).route("/", money);
  return app;
}

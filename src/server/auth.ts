import { timingSafeEqual } from "node:crypto";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { emailResetLink, ownedFiles, removeFiles } from "./account";
import { currentAppleSecret } from "./apple-secret";
import { getDb, schema, type Db } from "./db/client";
import { env } from "./env";
import { openInvite } from "./invites";
import { limit } from "./ops";

/** New accounts a day from one address. Each starts with free credits, so this keeps one person from farming them. */
const JOINS_A_DAY = 5;

const isSame = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Whether someone may open an account. An owner's address needs its own code. */
export function mayJoin(email: string, given: string): boolean {
  const isOwner = env.adminEmails.includes(email.trim().toLowerCase());
  const code = isOwner ? env.ownerCode : env.inviteCode;
  return code ? isSame(given.trim(), code) : !isOwner;
}

/** Whether a Google, GitHub or Apple sign-in may make a new account. They have checked the address, so the owner needs no code. */
export function mayJoinWithProvider(email: string): boolean {
  return env.inviteCode === "" || env.adminEmails.includes(email.trim().toLowerCase());
}

const addressOf = (headers: Headers | undefined): string => headers?.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

/** Counts a new account against the address it came from. */
async function countJoin(db: Db, headers: Headers | undefined): Promise<void> {
  await limit(db, `join:${addressOf(headers)}`, JOINS_A_DAY, 86_400).catch(() => { throw new APIError("TOO_MANY_REQUESTS", { code: "TOO_MANY_JOINS", message: "Too many new accounts from here today. Try again tomorrow." }); });
}

export function createAuth(db: Db) {
  // Held between the two halves of a deletion: the rows are gone by the time the files are removed.
  const leaving = new Map<string, Awaited<ReturnType<typeof ownedFiles>>>();
  return betterAuth({
    appName: "ToffeePix",
    baseURL: env.appUrl,
    basePath: "/api/auth",
    secret: env.secret,
    // Apple sends people back with a form post from its own site.
    trustedOrigins: env.hasApple ? [env.appUrl, "https://appleid.apple.com"] : [env.appUrl],
    database: drizzleAdapter(db, { provider: "pg", schema: { user: schema.users, session: schema.sessions, account: schema.accounts, verification: schema.verifications } }),
    // Traefik replaces X-Forwarded-For with the real client address.
    advanced: { database: { generateId: "uuid" }, ipAddress: { ipAddressHeaders: ["x-forwarded-for"] } },
    socialProviders: {
      // Prompts for an account each time, so someone on a shared computer can pick theirs.
      ...(env.hasGoogle ? { google: { clientId: env.googleClientId, clientSecret: env.googleClientSecret, prompt: "select_account" as const } } : {}),
      ...(env.hasGithub ? { github: { clientId: env.githubClientId, clientSecret: env.githubClientSecret } } : {}),
      // Read when used, so the signed secret is renewed while the server runs.
      ...(env.hasApple ? { apple: { clientId: env.appleClientId, get clientSecret() { return currentAppleSecret(); } } } : {}),
    },
    databaseHooks: {
      user: {
        create: {
          // A new account from Google, GitHub or Apple meets the same rules as one from the email form, which checks its own in the hook below.
          before: async (user, ctx) => {
            if (!ctx?.path?.startsWith("/callback")) return;
            if (!mayJoinWithProvider(user.email)) throw new APIError("FORBIDDEN", { code: "INVITE_REQUIRED", message: "ToffeePix is invite only right now." });
            await countJoin(db, ctx.headers);
          },
        },
      },
    },
    emailAndPassword: {
      enabled: true, minPasswordLength: 10, resetPasswordTokenExpiresIn: 3600, revokeSessionsOnPasswordReset: true,
      // Not waited for, so the answer takes as long for an unknown address as for a real one.
      sendResetPassword: async ({ user, token }) => { void emailResetLink(db, user.email, token); },
      // The link went to this address and was used, so the address is theirs. Google, GitHub or Apple can then join this account.
      onPasswordReset: async ({ user }) => { await db.update(schema.users).set({ emailVerified: true, updatedAt: new Date() }).where(eq(schema.users.id, user.id)); },
    },
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async (user) => {
          if (env.adminEmails.includes(user.email.toLowerCase())) throw new APIError("FORBIDDEN", { message: "The owner's account cannot be deleted here." });
          leaving.set(user.id, await ownedFiles(db, user.id));
        },
        afterDelete: async (user) => {
          await removeFiles(leaving.get(user.id) ?? []).catch((error) => console.error("files left behind after an account was deleted", error));
          leaving.delete(user.id);
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/delete-user" && !(ctx.body as { password?: unknown } | undefined)?.password) throw new APIError("BAD_REQUEST", { message: "Enter your password to delete your account." });
        if (ctx.path !== "/sign-up/email") return;
        const { email } = (ctx.body ?? {}) as { email?: unknown };
        const address = String(email ?? "");
        // A link to join someone's team lets a person in, though never as the owner of the site.
        const teamInvite = ctx.headers?.get("x-team-invite") ?? "";
        const isOwner = env.adminEmails.includes(address.trim().toLowerCase());
        if (teamInvite && !isOwner && (await openInvite(db, teamInvite))) return;
        if (!mayJoin(address, ctx.headers?.get("x-invite-code") ?? "")) throw new APIError("FORBIDDEN", { code: "INVITE_REQUIRED", message: "That invite code is not right." });
        await countJoin(db, ctx.headers);
      }),
    },
  });
}

let cached: Promise<ReturnType<typeof createAuth>> | undefined;
export const getAuth = () => (cached ??= getDb().then(createAuth));

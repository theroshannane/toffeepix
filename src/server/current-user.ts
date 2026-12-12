import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./auth";
import { getDb } from "./db/client";
import { openSession, SPACE_COOKIE, spaceFrom, type Session, type User } from "./session";

/** Who is signed in, or null. */
export async function currentUser(): Promise<User | null> {
  return (await (await getAuth()).api.getSession({ headers: await headers() }))?.user ?? null;
}

/** The signed-in person's session, or null for a visitor. */
export async function optionalSession(): Promise<Session | null> {
  const user = await currentUser();
  return user ? openSession(await getDb(), user, spaceFrom(`${SPACE_COOKIE}=${(await cookies()).get(SPACE_COOKIE)?.value ?? ""}`)) : null;
}

/** For pages that need a sign-in. */
export async function requireSession(): Promise<Session> {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  return openSession(await getDb(), user, spaceFrom(`${SPACE_COOKIE}=${(await cookies()).get(SPACE_COOKIE)?.value ?? ""}`));
}

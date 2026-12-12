import { desc, eq, sql } from "drizzle-orm";
import { PLANS, type PlanId } from "@/lib/plans";
import { grant, NOBODY } from "./credits";
import { schema, type Db } from "./db/client";
import { env } from "./env";
import type { Actor } from "./jobs";

export interface User { id: string; name: string; email: string }
export type Role = "owner" | "admin" | "member" | "viewer";
export interface Session extends Actor {
  user: User; isAdmin: boolean; role: Role;
  /** Set when the request came with a developer key rather than a signed-in browser. */
  keyId?: string; test?: boolean;
  /** A visitor without an account: they may look and see prices, nothing more. */
  guest?: boolean;
}

/** For a visitor. It belongs to no workspace, so every list it asks for is empty. */
export const guestSession = (): Session => ({ userId: NOBODY, workspaceId: NOBODY, plan: "free", user: { id: NOBODY, name: "Visitor", email: "" }, role: "viewer", isAdmin: false, guest: true });

/** The cookie that says which workspace a person is working in. */
export const SPACE_COOKIE = "uci_space";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const spaceFrom = (cookie: string | undefined | null): string | null => { const found = new RegExp(`(?:^|;\\s*)${SPACE_COOKIE}=([^;]+)`).exec(cookie ?? "")?.[1] ?? null; return found && UUID.test(found) ? found : null; };

const { workspaceMembers, workspaces } = schema;

/** The workspace the person chose, or their own. The first visit creates their own, with the free credits. */
export async function openSession(db: Db, user: User, wanted: string | null = null): Promise<Session> {
  const find = (on: Pick<Db, "select">) => on.select({ id: workspaces.id, plan: workspaces.plan, endsAt: workspaces.planEndsAt, role: workspaceMembers.role }).from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId)).where(eq(workspaceMembers.userId, user.id))
    .orderBy(desc(sql`${workspaces.id} = ${wanted ?? "00000000-0000-0000-0000-000000000000"}`), desc(sql`${workspaces.personalOwnerId} = ${user.id}`), workspaceMembers.createdAt).limit(1);

  let [workspace] = await find(db);
  if (!workspace) {
    workspace = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${user.id}))`);
      const [already] = await find(tx);
      if (already) return already;
      const [made] = await tx.insert(workspaces).values({ name: `${user.name.split(" ")[0] || "My"}'s studio`, personalOwnerId: user.id }).returning();
      await tx.insert(workspaceMembers).values({ workspaceId: made!.id, userId: user.id, role: "owner" });
      await grant(tx, { workspaceId: made!.id, amount: PLANS.free.credits, kind: "trial", grantKey: `trial:${user.id}`, note: "Free credits" });
      return { id: made!.id, plan: made!.plan, endsAt: made!.planEndsAt, role: "owner" as const };
    });
  }
  const isCurrent = workspace.endsAt !== null && workspace.endsAt > new Date();
  const plan: PlanId = isCurrent && Object.hasOwn(PLANS, workspace.plan) ? (workspace.plan as PlanId) : "free";
  return { userId: user.id, workspaceId: workspace.id, plan, user, role: workspace.role, isAdmin: env.adminEmails.includes(user.email.toLowerCase()) };
}

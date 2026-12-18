import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { CreateWorkspace } from "@/features/create/workspace";
import { optionalSession } from "@/server/current-user";
import { getDb, schema } from "@/server/db/client";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/create");

/** What the person chose to start with on the memory page, unless the address says otherwise. */
async function preferred(): Promise<Record<string, string>> {
  const who = await optionalSession();
  if (!who) return {};
  const [me] = await (await getDb()).select({ prefs: schema.workspaceMembers.prefs }).from(schema.workspaceMembers).where(and(eq(schema.workspaceMembers.workspaceId, who.workspaceId), eq(schema.workspaceMembers.userId, who.userId)));
  const p = me?.prefs ?? {};
  return { ...(p.quality ? { quality: p.quality } : {}), ...(p.aspect ? { aspect: p.aspect } : {}), ...(p.lookId ? { look: p.lookId } : {}) };
}

export default async function CreatePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const given = Object.entries(await searchParams).filter((entry): entry is [string, string] => typeof entry[1] === "string");
  const start = given.length === 0 ? Object.entries(await preferred()) : given;
  return <CreateWorkspace start={new URLSearchParams(start).toString()} />;
}

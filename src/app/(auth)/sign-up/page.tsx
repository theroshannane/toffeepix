import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/features/account/auth-form";
import { currentUser } from "@/server/current-user";
import { getDb } from "@/server/db/client";
import { env } from "@/server/env";
import { openInvite, safeNext, tokenInPath } from "@/server/invites";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await currentUser()) redirect(next);
  const token = tokenInPath(next);
  // Someone with a team invite does not need the preview code too.
  const teamInvite = token && (await openInvite(await getDb(), token)) ? token : undefined;
  return <AuthForm mode="up" needsInvite={env.inviteCode !== ""} next={next} teamInvite={teamInvite} socials={env.socialLogins} />;
}

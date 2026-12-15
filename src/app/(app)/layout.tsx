import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Providers } from "@/features/shell/providers";
import { Shell } from "@/features/shell/shell";
import { doorFor, OPEN_PAGES } from "@/lib/open-pages";
import { optionalSession } from "@/server/current-user";
import { env } from "@/server/env";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const who = await optionalSession();
  if (!who) {
    const path = (await headers()).get("x-path") ?? "/home";
    if (!OPEN_PAGES.test(path)) redirect(doorFor(path));
  }
  return <Providers><Shell isAdmin={who?.isAdmin ?? false} isGuest={!who} needsInvite={env.inviteCode !== ""} socials={env.socialLogins}>{children}</Shell></Providers>;
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/features/account/auth-form";
import { currentUser } from "@/server/current-user";
import { env } from "@/server/env";
import { safeNext } from "@/server/invites";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next: wanted, error } = await searchParams;
  const next = safeNext(wanted);
  if (await currentUser()) redirect(next);
  return <AuthForm mode="in" next={next} socials={env.socialLogins} problem={error?.slice(0, 60)} />;
}

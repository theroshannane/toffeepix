import type { Metadata } from "next";
import Link from "next/link";
import { AuthFrame } from "@/features/account/auth-form";
import { JoinButton } from "@/features/account/join-button";
import { currentUser } from "@/server/current-user";
import { getDb } from "@/server/db/client";
import { openInvite } from "@/server/invites";

export const metadata: Metadata = { title: "Join a team", robots: { index: false, follow: false } };

const PART: Record<string, string> = { admin: "an admin", member: "a member", viewer: "a viewer" };

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await openInvite(await getDb(), token);
  if (!found) {
    return (
      <AuthFrame title="This invite has gone" lead="It has been used, cancelled or has run out. Ask for a new link.">
        <Link href="/home" className="btn btn-plain">Go to your studio</Link>
      </AuthFrame>
    );
  }
  const user = await currentUser();
  const back = encodeURIComponent(`/join/${token}`);
  const from = found.from?.trim().split(/\s+/)[0] || "Someone";
  return (
    <AuthFrame title={`Join ${found.space}`} lead={`${from} asked you in as ${PART[found.invite.role] ?? "a member"}.`}>
      {user ? (
        <>
          <p className="mb-5 text-muted">You are signed in as {user.email}.</p>
          <JoinButton token={token} />
        </>
      ) : (
        <div className="grid gap-3">
          <Link href={`/sign-up?next=${back}`} className="btn btn-primary min-h-[50px] text-base">Create an account</Link>
          <Link href={`/sign-in?next=${back}`} className="btn btn-plain">I already have one</Link>
        </div>
      )}
    </AuthFrame>
  );
}

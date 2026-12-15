"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { keepDraft } from "@/client/draft";
import { Dialog, useSay } from "@/components/ui";
import { PLANS } from "@/lib/plans";
import type { SocialLogin } from "@/lib/social";
import { AuthFields } from "./auth-form";

type Mode = "in" | "up";

/** Opens the sign-up box. Making anything as a visitor opens it too. */
export const openJoin = (mode: Mode = "up"): void => { window.dispatchEvent(new CustomEvent("uci:join", { cancelable: true, detail: { mode } })); };

/** Sign up or sign in over the page, so the prompt and settings a visitor set up stay where they are. */
export function JoinDialog({ needsInvite, socials }: { needsInvite: boolean; socials: SocialLogin[] }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [here, setHere] = useState("/");
  const router = useRouter();
  const client = useQueryClient();
  const say = useSay();
  useEffect(() => {
    const open = (e: Event) => { e.preventDefault(); setHere(`${window.location.pathname}${window.location.search}`); setMode((e as CustomEvent<{ mode?: Mode } | null>).detail?.mode ?? "up"); };
    window.addEventListener("uci:join", open);
    return () => window.removeEventListener("uci:join", open);
  }, []);
  const done = () => {
    const wasNew = mode === "up";
    setMode(null);
    router.refresh();
    void client.invalidateQueries();
    say(wasNew ? `You're in, with ${PLANS.free.credits} free credits. Press the button again to make it.` : "Signed in. Press the button again to make it.");
  };
  const isNew = mode === "up";
  return (
    <Dialog open={mode !== null} onClose={() => setMode(null)} title={isNew ? "Sign up free to make it" : "Welcome back"}>
      <p className="-mt-2 mb-6 text-muted">{isNew ? `You start with ${PLANS.free.credits} free credits, no card. What you set up stays on this page.` : "Sign in and carry on where you are."}</p>
      <AuthFields key={mode ?? "closed"} mode={mode ?? "up"} needsInvite={needsInvite} onDone={done} social={{ providers: socials, next: here, onLeave: keepDraft }} />
      <p className="mt-6 text-sm text-muted">{isNew ? "Already have an account? " : "New here? "}<button type="button" onClick={() => setMode(isNew ? "in" : "up")} className="font-medium text-accent-deep underline underline-offset-4">{isNew ? "Sign in" : "Sign up free"}</button></p>
    </Dialog>
  );
}

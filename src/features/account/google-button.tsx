"use client";

import { useState } from "react";
import { auth } from "@/client/auth";
import { Spinner } from "@/components/ui";

/** What a refused Google sign-in comes back with, said plainly. */
export function googleProblem(code: string | undefined): string {
  if (!code) return "";
  if (code === "account_not_linked") return "That email already has an account here. Sign in with your password.";
  if (code === "INVITE_REQUIRED") return "ToffeePix is invite only right now. Ask for an invite code.";
  if (code === "TOO_MANY_JOINS") return "Too many new accounts from here today. Try again tomorrow.";
  if (code === "access_denied") return "Google sign-in was cancelled.";
  return "Google sign-in did not work. Try again, or use your email.";
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/** Sends the person to Google and back to `next`. `onLeave` runs just before they go. */
export function GoogleButton({ next, onLeave }: { next: string; onLeave?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const go = async () => {
    setBusy(true);
    setError("");
    onLeave?.();
    const result = await auth.signIn.social({ provider: "google", callbackURL: next, newUserCallbackURL: next, errorCallbackURL: `/sign-in?next=${encodeURIComponent(next)}` });
    if (result.error) { setBusy(false); setError(googleProblem(result.error.code ?? "failed")); }
  };
  return (
    <div className="grid gap-2">
      <button type="button" onClick={() => void go()} disabled={busy} className="btn btn-plain min-h-[50px] w-full gap-3 text-base text-ink">{busy ? <Spinner label="Going to Google" /> : <GoogleMark />}Continue with Google</button>
      {error && <p role="alert" className="text-sm text-red-deep">{error}</p>}
      <p className="my-2 flex items-center gap-3 text-[13px] text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or use your email</p>
    </div>
  );
}

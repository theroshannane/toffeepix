"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { auth } from "@/client/auth";
import { Field, Problem, Spinner } from "@/components/ui";
import { AuthFrame } from "./auth-form";

const BackToSignIn = () => <p className="mt-6 text-sm"><Link href="/sign-in" className="font-medium text-accent-deep underline underline-offset-4">Back to sign in</Link></p>;

export function ForgotForm({ canEmail }: { canEmail: boolean }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setState("busy");
    setError("");
    const result = await auth.requestPasswordReset({ email });
    setState(result.error ? "idle" : "sent");
    if (result.error) setError(result.error.status === 429 ? "Too many tries. Wait a minute." : "That did not work. Try again.");
  };
  if (!canEmail) return <AuthFrame title="Forgot your password?" lead="We cannot send emails in this preview yet. Ask the person who invited you to help."><BackToSignIn /></AuthFrame>;
  if (state === "sent") return <AuthFrame title="Check your email" lead={`If ${email} has an account, a link is on its way. It works for one hour.`}><BackToSignIn /></AuthFrame>;
  return (
    <AuthFrame title="Forgot your password?" lead="We will email you a link to choose a new one.">
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        <Field label="Email">{(ids) => <input {...ids} className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        {error && <Problem>{error}</Problem>}
        <button type="submit" disabled={state === "busy"} className="btn btn-primary mt-2 min-h-[50px] text-base">{state === "busy" && <Spinner label="One moment" />}Email me a link</button>
      </form>
      <BackToSignIn />
    </AuthFrame>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const result = await auth.resetPassword({ newPassword: password, token });
    setBusy(false);
    if (result.error) setError(result.error.status === 429 ? "Too many tries. Wait a minute." : "This link has been used or is too old. Ask for a new one.");
    else setDone(true);
  };
  if (done) return <AuthFrame title="Password changed" lead="Every device is signed out. Sign in with your new password."><Link href="/sign-in" className="btn btn-primary min-h-[50px] w-full text-base">Sign in</Link></AuthFrame>;
  if (!token) return <AuthFrame title="This link is not complete" lead="Open it from the email again, or ask for a new one."><Link href="/forgot" className="btn btn-primary min-h-[50px] w-full text-base">Ask for a new link</Link></AuthFrame>;
  return (
    <AuthFrame title="Choose a new password" lead="You will sign in with it on every device.">
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        <Field label="New password" hint="10 letters or more">{(ids) => <input {...ids} className="input" type="password" required minLength={10} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        {error && <Problem>{error}</Problem>}
        {error && <Link href="/forgot" className="text-sm font-medium text-accent-deep underline underline-offset-4">Ask for a new link</Link>}
        <button type="submit" disabled={busy} className="btn btn-primary mt-2 min-h-[50px] text-base">{busy && <Spinner label="One moment" />}Save password</button>
      </form>
    </AuthFrame>
  );
}

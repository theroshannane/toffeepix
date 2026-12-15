"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { auth } from "@/client/auth";
import { Wordmark } from "@/components/logo";
import { Field, Problem, Spinner } from "@/components/ui";
import { PLANS } from "@/lib/plans";
import type { SocialLogin } from "@/lib/social";
import { SocialButtons, socialProblem } from "./social-buttons";

/** The page around every sign-in form. */
export function AuthFrame({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <main className="flex flex-col px-6 py-6 sm:px-10">
        <Link href="/" aria-label="ToffeePix"><Wordmark /></Link>
        <div className="m-auto w-full max-w-[380px] py-12">
          <h1 className="caps text-[34px]">{title}</h1>
          <p className="mt-2 mb-8 text-muted">{lead}</p>
          {children}
        </div>
      </main>
      <aside aria-hidden="true" className="light-table m-3 hidden grid-cols-2 gap-3 overflow-hidden rounded-[30px] p-6 lg:grid">
        {/* eslint-disable @next/next/no-img-element */}
        <div className="flex flex-col gap-3"><img src="/frames/04.webp" alt="" className="min-h-0 w-full flex-[5] rounded-2xl object-cover" /><img src="/frames/03.webp" alt="" className="min-h-0 w-full flex-[4] rounded-2xl object-cover" /></div>
        <div className="flex flex-col gap-3 pt-14"><img src="/frames/06.webp" alt="" className="min-h-0 w-full flex-[3] rounded-2xl object-cover" /><img src="/frames/01.webp" alt="" className="min-h-0 w-full flex-[5] rounded-2xl object-cover" /></div>
        {/* eslint-enable @next/next/no-img-element */}
      </aside>
    </div>
  );
}

interface Props { mode: "in" | "up"; needsInvite?: boolean; next?: string; teamInvite?: string; socials?: SocialLogin[]; problem?: string }

interface FieldsProps { mode: "in" | "up"; needsInvite?: boolean; teamInvite?: string; onDone: () => void; social?: { providers: SocialLogin[]; next: string; onLeave?: () => void } }

/** The name, email and password boxes, for the sign-in pages and the sign-up box over a studio. */
export function AuthFields({ mode, needsInvite, teamInvite, onDone, social }: FieldsProps) {
  const [form, setForm] = useState({ name: "", email: "", password: "", invite: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isNew = mode === "up";
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { email, password } = form;
    const result = isNew ? await auth.signUp.email({ name: form.name.trim(), email, password }, { headers: teamInvite ? { "x-team-invite": teamInvite } : { "x-invite-code": form.invite.trim() } }) : await auth.signIn.email({ email, password });
    if (!result.error) { onDone(); return; }
    setBusy(false);
    setError(result.error.message ?? (result.error.status === 429 ? "Too many tries. Wait a minute." : "That did not work. Try again."));
  };

  return (
    <>
      {social && !teamInvite && <SocialButtons providers={social.providers} next={social.next} onLeave={social.onLeave} />}
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {isNew && <Field label="Name">{(ids) => <input {...ids} className="input" required maxLength={80} autoComplete="name" value={form.name} onChange={set("name")} />}</Field>}
        <Field label="Email">{(ids) => <input {...ids} className="input" type="email" required autoComplete="email" value={form.email} onChange={set("email")} />}</Field>
        <Field label="Password" hint={isNew ? "10 letters or more" : undefined}>{(ids) => <input {...ids} className="input" type="password" required minLength={isNew ? 10 : undefined} autoComplete={isNew ? "new-password" : "current-password"} value={form.password} onChange={set("password")} />}</Field>
        {!isNew && <Link href="/forgot" className="-mt-1 w-fit text-sm font-medium text-accent-deep underline underline-offset-4">Forgot your password?</Link>}
        {isNew && needsInvite && !teamInvite && <Field label="Invite code" hint="This is a private preview.">{(ids) => <input {...ids} className="input" required autoComplete="off" value={form.invite} onChange={set("invite")} />}</Field>}
        {error && <Problem>{error}</Problem>}
        <button type="submit" disabled={busy} className="btn btn-primary mt-2 min-h-[50px] text-base">{busy && <Spinner label="One moment" />}{isNew ? "Create account" : "Sign in"}</button>
        {isNew && <p className="text-[13px] text-muted">By creating an account you agree to the <Link href="/terms" className="underline underline-offset-4">terms</Link> and <Link href="/privacy" className="underline underline-offset-4">privacy notice</Link>.</p>}
      </form>
    </>
  );
}

export function AuthForm({ mode, needsInvite, next = "/home", teamInvite, socials = [], problem }: Props) {
  const isNew = mode === "up";
  return (
    <AuthFrame title={isNew ? "Make your first frame" : "Welcome back"} lead={isNew ? `You start with ${PLANS.free.credits} free credits. No card.` : "Sign in to carry on."}>
      {problem && <div className="mb-5"><Problem>{socialProblem(problem)}</Problem></div>}
      <AuthFields mode={mode} needsInvite={needsInvite} teamInvite={teamInvite} onDone={() => window.location.assign(next)} social={{ providers: socials, next }} />
      <p className="mt-6 text-sm text-muted">{isNew ? "Already have an account? " : "New here? "}<Link href={`${isNew ? "/sign-in" : "/sign-up"}${next === "/home" ? "" : `?next=${encodeURIComponent(next)}`}`} className="font-medium text-accent-deep underline underline-offset-4">{isNew ? "Sign in" : "Create an account"}</Link></p>
    </AuthFrame>
  );
}

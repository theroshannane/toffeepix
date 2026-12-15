"use client";

import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { useState, type FormEvent } from "react";
import { auth } from "@/client/auth";
import { useMe } from "@/client/hooks";
import { Dialog, Field, Problem, useSay } from "@/components/ui";
import { SheetSkeleton } from "@/features/gallery/contact-sheet";
import { PageHead } from "@/features/shell/shell";
import { Brands } from "./brands";

const MIN_PASSWORD = 10;

export function SettingsView() {
  const { data: me } = useMe();
  if (!me) return <SheetSkeleton />;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHead title="Settings" />
      <Brands />
      <Profile name={me.user.name} email={me.user.email} />
      <Password />
      <button type="button" className="btn btn-plain" onClick={() => void auth.signOut().finally(() => window.location.assign("/"))}><LogOut size={18} />Sign out</button>
      <DeleteAccount isOwner={me.isAdmin} />
    </div>
  );
}

function Profile({ name, email }: { name: string; email: string }) {
  const say = useSay();
  const client = useQueryClient();
  const [value, setValue] = useState(name);
  const save = async (e: FormEvent) => { e.preventDefault(); const { error } = await auth.updateUser({ name: value.trim() }); if (error) say(error.message ?? "Could not save", "bad"); else { say("Saved"); void client.invalidateQueries({ queryKey: ["me"] }); } };
  return (
    <section aria-labelledby="you" className="mb-12"><h2 id="you" className="mb-4 text-2xl">You</h2>
      <form onSubmit={(e) => void save(e)} className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
        <Field label="Name">{(ids) => <input {...ids} className="input" required maxLength={80} autoComplete="name" value={value} onChange={(e) => setValue(e.target.value)} />}</Field>
        <Field label="Email">{(ids) => <input {...ids} className="input bg-paper text-muted" readOnly value={email} />}</Field>
        <button type="submit" className="btn btn-plain" disabled={!value.trim() || value.trim() === name}>Save</button>
      </form>
    </section>
  );
}

function Password() {
  const say = useSay();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "" });
  const save = async (e: FormEvent) => { e.preventDefault(); const { error } = await auth.changePassword({ ...form, revokeOtherSessions: true }); if (error) say(error.message ?? "Could not change it", "bad"); else { say("Password changed. Other devices are signed out."); setForm({ currentPassword: "", newPassword: "" }); } };
  return (
    <section aria-labelledby="password" className="mb-12"><h2 id="password" className="mb-4 text-2xl">Password</h2>
      <form onSubmit={(e) => void save(e)} className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
        <Field label="Current password">{(ids) => <input {...ids} className="input" type="password" required autoComplete="current-password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} />}</Field>
        <Field label={`New password, ${MIN_PASSWORD} letters or more`}>{(ids) => <input {...ids} className="input" type="password" required minLength={MIN_PASSWORD} autoComplete="new-password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} />}</Field>
        <button type="submit" className="btn btn-plain" disabled={form.newPassword.length < MIN_PASSWORD}>Change</button>
      </form>
    </section>
  );
}

function DeleteAccount({ isOwner }: { isOwner: boolean }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (isOwner) return null;
  const remove = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const result = await auth.deleteUser({ password });
    if (!result.error) { window.location.assign("/"); return; }
    setBusy(false);
    setError(result.error.message ?? "Could not delete the account");
  };
  return (
    <section aria-labelledby="leave" className="mt-14 border-t border-line pt-8"><h2 id="leave" className="text-lg">Delete your account</h2>
      <p className="mt-1 mb-3 max-w-lg text-sm text-muted">Everything goes: your files, projects, brands, characters and any credits left. This cannot be undone.</p>
      <button type="button" className="btn btn-danger -ml-3.5" onClick={() => setOpen(true)}>Delete my account</button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Delete your account?">
        <form onSubmit={(e) => void remove(e)} className="flex flex-col gap-4">
          <p>Download anything you want to keep first. Unused credits are lost.</p>
          <Field label="Your password">{(ids) => <input {...ids} className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
          {error && <Problem>{error}</Problem>}
          <div className="flex gap-2"><button type="submit" disabled={busy || !password} className="btn bg-red-deep text-canvas">Delete everything</button><button type="button" className="btn btn-quiet" onClick={() => setOpen(false)}>Keep my account</button></div>
        </form>
      </Dialog>
    </section>
  );
}

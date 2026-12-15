"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Link2, LogOut, Plus, Trash2, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, problem, type Role, type Team } from "@/client/api";
import { useTeam } from "@/client/hooks";
import { switchTo } from "@/client/space";
import { Dialog, Field, Problem, Spinner, useSay } from "@/components/ui";
import { SheetSkeleton } from "@/features/gallery/contact-sheet";
import { PageHead } from "@/features/shell/shell";

const ROLE: Record<Role, { name: string; can: string }> = {
  owner: { name: "Owner", can: "Everything, and pays" },
  admin: { name: "Admin", can: "Makes, invites and pays" },
  member: { name: "Member", can: "Makes and edits work" },
  viewer: { name: "Viewer", can: "Looks, comments, downloads" },
};
const INVITABLE: Role[] = ["member", "viewer", "admin"];
const runs = (role: Role) => role === "owner" || role === "admin";


export function TeamView() {
  const team = useTeam();
  if (team.isError) return <Problem onRetry={() => void team.refetch()}>{problem(team.error)}</Problem>;
  if (!team.data) return <SheetSkeleton />;
  const t = team.data;
  return (
    <div className="mx-auto max-w-4xl">
      <PageHead title="Team" action={<NewTeam />}>Work together in one workspace. Everything made here, and every credit spent, belongs to it.</PageHead>
      <Spaces team={t} />
      <Name key={t.workspace.id} team={t} />
      <Members team={t} />
      {runs(t.role) && <Invites team={t} />}
    </div>
  );
}

function Spaces({ team }: { team: Team }) {
  const say = useSay();
  const [busy, setBusy] = useState("");
  if (team.spaces.length < 2) return null;
  const go = (id: string) => { setBusy(id); switchTo(id).catch((e) => { setBusy(""); say(problem(e), "bad"); }); };
  return (
    <section aria-labelledby="spaces" className="mb-12">
      <h2 id="spaces" className="mb-4 text-2xl">Your workspaces</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {team.spaces.map((s) => (
          <li key={s.id}>
            <button type="button" disabled={s.isCurrent || busy !== ""} onClick={() => go(s.id)} aria-current={s.isCurrent ? "true" : undefined}
              className={`group flex w-full items-center gap-4 rounded-3xl border p-4 text-left transition-colors ${s.isCurrent ? "border-accent bg-accent-wash" : "border-line bg-surface hover:border-field hover:bg-paper"}`}>
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-lg font-semibold ${s.isCurrent ? "bg-accent text-canvas" : "bg-paper text-ink"}`} aria-hidden="true">{s.name.slice(0, 1).toUpperCase() || "W"}</span>
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">{s.name}{s.isPersonal && <span className="ml-2 text-[13px] font-normal text-muted">just you</span>}</span><span className="text-[13px] text-muted">{ROLE[s.role].name}</span></span>
              {s.isCurrent ? <Check size={18} className="text-accent-deep" aria-label="You are here" /> : busy === s.id ? <Spinner label="Moving" /> : <span className="text-sm font-medium text-accent-deep opacity-0 transition-opacity group-hover:opacity-100">Open</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Name({ team }: { team: Team }) {
  const say = useSay();
  const client = useQueryClient();
  const [name, setName] = useState(team.workspace.name);
  const save = useMutation({ mutationFn: () => api("/team", { method: "PATCH", json: { name: name.trim() } }), onSuccess: () => { say("Saved"); void client.invalidateQueries({ queryKey: ["team"] }); }, onError: (e) => say(problem(e), "bad") });
  if (!runs(team.role)) return <p className="mb-10 text-lg">You are in <strong className="font-semibold">{team.workspace.name}</strong> as {ROLE[team.role].name.toLowerCase()}.</p>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="mb-12 grid items-end gap-4 sm:grid-cols-[1fr_auto]">
      <Field label="Workspace name">{(ids) => <input {...ids} className="input" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <button type="submit" className="btn btn-plain" disabled={!name.trim() || name.trim() === team.workspace.name || save.isPending}>Save</button>
    </form>
  );
}

function Members({ team }: { team: Team }) {
  const say = useSay();
  const client = useQueryClient();
  const change = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: Role | null }) => api(`/team/members/${userId}`, role ? { method: "PATCH", json: { role } } : { method: "DELETE" }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ["team"] }), onError: (e) => say(problem(e), "bad"),
  });
  const leave = useMutation({ mutationFn: () => api("/team/members/me", { method: "DELETE" }), onSuccess: () => { const home = team.spaces.find((s) => s.isPersonal); if (home) void switchTo(home.id); else window.location.assign("/home"); }, onError: (e) => say(problem(e), "bad") });
  const mayChange = (role: Role) => role !== "owner" && (team.role === "owner" || (team.role === "admin" && role !== "admin"));
  return (
    <section aria-labelledby="people" className="mb-12">
      <h2 id="people" className="mb-4 flex items-center gap-2 text-2xl">People <span className="nums text-base font-normal text-muted">{team.members.length}</span></h2>
      <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface">
        {team.members.map((m) => (
          <li key={m.userId} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-paper font-semibold" aria-hidden="true">{m.name.slice(0, 1).toUpperCase()}</span>
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{m.name}{m.userId === team.me && <span className="ml-2 text-[13px] font-normal text-muted">you</span>}</span><span className="block truncate text-[13px] text-muted">{m.email}</span></span>
            {mayChange(m.role) && m.userId !== team.me ? (
              <>
                <label className="sr-only" htmlFor={`role-${m.userId}`}>Part for {m.name}</label>
                <select id={`role-${m.userId}`} className="input min-h-[40px] w-auto py-1" value={m.role} onChange={(e) => change.mutate({ userId: m.userId, role: e.target.value as Role })}>
                  {INVITABLE.filter((r) => r !== "admin" || team.role === "owner").map((r) => <option key={r} value={r}>{ROLE[r].name}</option>)}
                </select>
                <button type="button" className="btn btn-icon btn-quiet" aria-label={`Remove ${m.name}`} onClick={() => change.mutate({ userId: m.userId, role: null })}><Trash2 size={17} /></button>
              </>
            ) : <span className="rounded-full bg-paper px-3 py-1 text-[13px] text-muted" title={ROLE[m.role].can}>{ROLE[m.role].name}</span>}
          </li>
        ))}
      </ul>
      {team.role !== "owner" && <button type="button" className="btn btn-quiet mt-3 -ml-3" disabled={leave.isPending} onClick={() => leave.mutate()}><LogOut size={17} />Leave this workspace</button>}
    </section>
  );
}

function Invites({ team }: { team: Team }) {
  const say = useSay();
  const client = useQueryClient();
  const [role, setRole] = useState<Role>("member");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const make = useMutation({ mutationFn: () => api<{ link: string }>("/team/invites", { json: { role, days: 7 } }), onSuccess: (r) => { setLink(r.link); setCopied(false); void client.invalidateQueries({ queryKey: ["team"] }); }, onError: (e) => say(problem(e), "bad") });
  const cancel = useMutation({ mutationFn: (id: string) => api(`/team/invites/${id}`, { method: "DELETE" }), onSuccess: () => void client.invalidateQueries({ queryKey: ["team"] }) });
  const copy = () => void navigator.clipboard.writeText(link).then(() => setCopied(true), () => say("Copy the link by hand", "bad"));
  return (
    <section aria-labelledby="invite" className="mb-12">
      <h2 id="invite" className="mb-1 text-2xl">Invite someone</h2>
      <p className="mb-5 text-muted">Each link lets one person in and lasts a week. Send it any way you like.</p>
      <div className="rounded-[28px] border border-line bg-surface p-5">
        <fieldset className="mb-4 min-w-0"><legend className="mb-2 text-sm font-medium">They join as</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {INVITABLE.filter((r) => r !== "admin" || team.role === "owner").map((r) => (
              <label key={r} className={`cursor-pointer rounded-2xl border px-4 py-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${role === r ? "border-accent bg-accent-wash" : "border-line hover:bg-paper"}`}>
                <input type="radio" name="invite-role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
                <span className="block font-medium">{ROLE[r].name}</span><span className="text-[13px] text-muted">{ROLE[r].can}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {link ? (
          <div className="flex flex-wrap items-center gap-2">
            <input readOnly value={link} aria-label="Invite link" className="input min-w-0 flex-1 bg-paper font-mono text-[13px]" onFocus={(e) => e.target.select()} />
            <button type="button" className="btn btn-primary" onClick={copy}>{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? "Copied" : "Copy"}</button>
            <button type="button" className="btn btn-quiet" onClick={() => setLink("")}>Another</button>
          </div>
        ) : <button type="button" className="btn btn-primary" disabled={make.isPending} onClick={() => make.mutate()}>{make.isPending ? <Spinner label="Making the link" /> : <Link2 size={17} />}Make a link</button>}
      </div>
      {team.invites.length > 0 && (
        <ul className="mt-4 grid gap-2">
          {team.invites.map((i) => (
            <li key={i.id} className="flex items-center gap-3 rounded-2xl bg-paper px-4 py-2.5 text-sm">
              <Link2 size={16} className="text-muted" aria-hidden="true" />
              <span className="flex-1">Waiting: {ROLE[i.role].name.toLowerCase()}, until {new Date(i.expiresAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
              <button type="button" className="btn btn-quiet btn-small" onClick={() => cancel.mutate(i.id)}>Cancel</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function NewTeam() {
  const say = useSay();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const make = useMutation({ mutationFn: () => api("/teams", { json: { name: name.trim() } }), onSuccess: () => window.location.assign("/team"), onError: (e) => say(problem(e), "bad") });
  const submit = (e: FormEvent) => { e.preventDefault(); make.mutate(); };
  return (
    <>
      <button type="button" className="btn btn-plain" onClick={() => setOpen(true)}><Plus size={18} />New team</button>
      <Dialog open={open} onClose={() => setOpen(false)} title="A new team workspace">
        <form onSubmit={submit} className="grid gap-4">
          <p className="text-muted"><Users size={17} className="mr-1 inline align-[-3px]" aria-hidden="true" />It starts empty, with its own credits and its own work. You own it.</p>
          <Field label="Name">{(ids) => <input {...ids} className="input" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="North Star Studio" />}</Field>
          <button type="submit" className="btn btn-primary" disabled={!name.trim() || make.isPending}>{make.isPending && <Spinner label="Making it" />}Make it</button>
        </form>
      </Dialog>
    </>
  );
}

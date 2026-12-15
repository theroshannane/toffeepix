"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Bot, Eraser } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api, problem, type Memory } from "@/client/api";
import { useLooks, useMemory } from "@/client/hooks";
import { Choice, Dialog, Problem, Spinner, useSay } from "@/components/ui";
import { SheetSkeleton } from "@/features/gallery/contact-sheet";
import { PageHead } from "@/features/shell/shell";
import { ASPECTS, QUALITIES, type Quality } from "@/lib/models";

const QUALITY_NAME: Record<Quality, string> = { economy: "Draft", standard: "Standard", premium: "Best" };
const SHAPE_NAME: Record<string, string> = { "1:1": "Square", "4:5": "Portrait", "9:16": "Story", "16:9": "Wide", "4:3": "Classic" };
const KEPT: { key: keyof Memory["counts"]; label: string; href: string; about: string }[] = [
  { key: "brands", label: "Brands", href: "/settings", about: "Colours, fonts and tone" },
  { key: "characters", label: "Characters", href: "/characters", about: "Faces kept the same" },
  { key: "looks", label: "Looks", href: "/looks", about: "Styles added to prompts" },
  { key: "products", label: "Products", href: "/products", about: "Things for sale, and true facts" },
  { key: "films", label: "Films", href: "/film", about: "Scripts, shots and scenes" },
  { key: "worlds", label: "Worlds", href: "/worlds", about: "Places, light and props" },
];

export function MemoryView() {
  const memory = useMemory();
  if (memory.isError) return <Problem onRetry={() => void memory.refetch()}>{problem(memory.error)}</Problem>;
  if (!memory.data) return <SheetSkeleton />;
  const m = memory.data;
  return (
    <div className="mx-auto max-w-4xl">
      <PageHead title="What the studio remembers" action={<ForgetAll />}>Everything kept to make your work faster, in one place. It stays in this workspace and is never used to train models.</PageHead>
      <Starting key={JSON.stringify(m.prefs)} prefs={m.prefs} />
      <Agents agents={m.agents} />
      <section aria-labelledby="kit" className="mb-12">
        <h2 id="kit" className="mb-4 text-2xl">Kept in your kit</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {KEPT.map((k) => (
            <li key={k.key}><Link href={k.href} className="group flex h-full flex-col rounded-3xl border border-line bg-surface p-4 transition-colors hover:border-field hover:bg-paper">
              <span className="flex items-baseline justify-between"><span className="nums text-3xl font-semibold">{m.counts[k.key]}</span><ArrowUpRight size={17} className="text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" /></span>
              <span className="mt-1 font-medium">{k.label}</span><span className="text-[13px] text-muted">{k.about}</span>
            </Link></li>
          ))}
        </ul>
      </section>
      {m.projects.length > 0 && (
        <section aria-labelledby="briefs" className="mb-12">
          <h2 id="briefs" className="mb-4 text-2xl">Project notes</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface">
            {m.projects.map((p) => <li key={p.id}><Link href={`/projects/${p.id}`} className="block px-5 py-4 hover:bg-paper"><span className="font-medium">{p.name}</span>{p.client && <span className="text-muted"> for {p.client}</span>}<span className="mt-0.5 line-clamp-2 block text-sm text-muted">{p.brief}</span></Link></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}

function Starting({ prefs }: { prefs: Memory["prefs"] }) {
  const say = useSay();
  const client = useQueryClient();
  const looks = useLooks();
  const [quality, setQuality] = useState<Quality>(prefs.quality ?? "economy");
  const [aspect, setAspect] = useState<string>(prefs.aspect ?? "1:1");
  const [lookId, setLookId] = useState(prefs.lookId ?? "");
  const save = useMutation({
    mutationFn: () => api("/memory/prefs", { method: "PUT", json: { quality, aspect, ...(lookId ? { lookId } : {}) } }),
    onSuccess: () => { say("Saved. New pictures start this way."); void client.invalidateQueries({ queryKey: ["memory"] }); }, onError: (e) => say(problem(e), "bad"),
  });
  return (
    <section aria-labelledby="starting" className="mb-12">
      <h2 id="starting" className="mb-1 text-2xl">How new pictures start</h2>
      <p className="mb-5 text-muted">Only for you. You can still change each one as you make it.</p>
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="grid gap-5 rounded-[28px] border border-line bg-surface p-5">
        <Choice<Quality> label="Quality" value={quality} onChange={setQuality} options={QUALITIES.map((q) => ({ value: q, label: QUALITY_NAME[q] }))} />
        <Choice<string> label="Shape" value={aspect} onChange={setAspect} options={ASPECTS.map((a) => ({ value: a, label: SHAPE_NAME[a] ?? a }))} />
        <label className="grid gap-1.5 text-sm font-medium">Look
          <select className="input" value={lookId} onChange={(e) => setLookId(e.target.value)}>
            <option value="">None</option>
            {(looks.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <div><button type="submit" className="btn btn-primary" disabled={save.isPending}>{save.isPending && <Spinner label="Saving" />}Save</button></div>
      </form>
    </section>
  );
}

function Agents({ agents }: { agents: Memory["agents"] }) {
  const say = useSay();
  const client = useQueryClient();
  const forget = useMutation({
    mutationFn: (id: string) => api(`/agents/${id}`, { method: "PATCH", json: { memory: "" } }),
    onSuccess: () => { for (const key of ["memory", "agents"]) void client.invalidateQueries({ queryKey: [key] }); }, onError: (e) => say(problem(e), "bad"),
  });
  return (
    <section aria-labelledby="agent-memory" className="mb-12">
      <h2 id="agent-memory" className="mb-1 text-2xl">What agents were told to remember</h2>
      <p className="mb-5 text-muted">Agents keep notes when you ask them to remember something.</p>
      {agents.length === 0 ? <p className="rounded-3xl bg-paper px-5 py-4 text-muted">Nothing yet.</p> : (
        <ul className="grid gap-3">
          {agents.map((a) => (
            <li key={a.id} className="rounded-3xl border border-line bg-surface p-5">
              <div className="mb-2 flex items-center gap-2"><Bot size={18} className="text-muted" aria-hidden="true" /><span className="flex-1 font-medium">{a.name}</span>
                <button type="button" className="btn btn-quiet btn-small" disabled={forget.isPending} onClick={() => forget.mutate(a.id)}><Eraser size={15} />Forget</button></div>
              <p className="text-sm whitespace-pre-line text-soft">{a.memory}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ForgetAll() {
  const say = useSay();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const wipe = useMutation({
    mutationFn: () => api("/memory", { method: "DELETE" }),
    onSuccess: () => { setOpen(false); say("Forgotten"); for (const key of ["memory", "agents"]) void client.invalidateQueries({ queryKey: [key] }); }, onError: (e) => say(problem(e), "bad"),
  });
  return (
    <>
      <button type="button" className="btn btn-plain" onClick={() => setOpen(true)}><Eraser size={17} />Forget all of it</button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Forget everything remembered?">
        <p className="mb-5 text-muted">Agents lose their notes and your starting choices go back to the usual ones. Your work, kit and projects are kept. This cannot be undone.</p>
        <div className="flex gap-2"><button type="button" className="btn btn-danger" disabled={wipe.isPending} onClick={() => wipe.mutate()}>{wipe.isPending && <Spinner label="Forgetting" />}Forget it</button><button type="button" className="btn btn-quiet" onClick={() => setOpen(false)}>Keep it</button></div>
      </Dialog>
    </>
  );
}

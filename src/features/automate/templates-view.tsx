"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Blocks, Bot, Flag, Palette, Search, Share2, Star, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useDeferredValue, useState, type FormEvent } from "react";
import { api, problem, type TemplateCard, type TemplateKind } from "@/client/api";
import { useAgents, useLooks, useTemplate, useTemplates, useWorkflows } from "@/client/hooks";
import { Choice, Dialog, Empty, Field, Problem, Spinner, useSay } from "@/components/ui";
import { PageHead } from "@/features/shell/shell";
import { AGENT_TOOLS, type AgentTool } from "@/lib/agents";
import type { Step } from "@/lib/workflow";
import { MiniMap } from "./flow-map";

type Filter = "all" | TemplateKind;
const KIND: Record<TemplateKind, { one: string; icon: typeof Blocks; open: (id: string) => string }> = {
  workflow: { one: "Workflow", icon: Blocks, open: (id) => `/workflows/${id}` },
  agent: { one: "Agent", icon: Bot, open: () => "/agents" },
  look: { one: "Look", icon: Palette, open: () => "/looks" },
};
const STATUS = { waiting: "Waiting to be checked", live: "Shown to everyone", refused: "Not shown" } as const;

function Stars({ value, count }: { value: number | null; count: number }) {
  if (value === null) return <span className="text-muted">No reviews yet</span>;
  return <span className="nums flex items-center gap-1"><Star size={14} className="fill-[#f59e0b] text-[#f59e0b]" aria-hidden="true" />{value.toFixed(1)}<span className="text-muted">({count})</span></span>;
}

/** The picture at the top of a card: the flow itself, the agent's tools, or the look's colours. */
function Face({ t, big }: { t: TemplateCard; big?: boolean }) {
  if (t.kind === "workflow") return <span className="max-w-full overflow-hidden mask-[linear-gradient(90deg,#000_80%,transparent)]"><MiniMap steps={(t.content.steps as Step[] | undefined) ?? []} /></span>;
  if (t.kind === "agent") {
    const tools = ((t.content.tools as AgentTool[] | undefined) ?? []).filter((x) => x in AGENT_TOOLS);
    return (
      <span className="flex max-w-full flex-wrap justify-center gap-1.5 px-2">
        {tools.length === 0 ? <span className="text-sm text-muted">Thinks and writes only</span> : tools.slice(0, big ? 12 : 5).map((x) => <span key={x} className="rounded-full border border-line bg-surface px-2.5 py-1 text-[12px] text-soft">{AGENT_TOOLS[x].name}</span>)}
        {!big && tools.length > 5 && <span className="px-1 py-1 text-[12px] text-muted">+{tools.length - 5}</span>}
      </span>
    );
  }
  const colors = (t.content.colors as string[] | undefined) ?? [];
  return (
    <span className="flex w-full flex-col items-center gap-3 px-6">
      {colors.length > 0 && <span className="flex h-10 w-full max-w-[220px] overflow-hidden rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/8%)]">{colors.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</span>}
      <span className={`text-center text-sm text-soft italic ${big ? "" : "line-clamp-2"}`}>{String(t.content.words ?? "")}</span>
    </span>
  );
}

function Card({ t, onOpen }: { t: TemplateCard; onOpen: () => void }) {
  const Icon = KIND[t.kind].icon;
  return (
    <li>
      <button type="button" onClick={onOpen} className="card group block h-full w-full overflow-hidden text-left transition-shadow hover:shadow-lift">
        <span className="light-table grid h-36 place-items-center overflow-hidden px-4"><Face t={t} /></span>
        <span className="block px-5 pt-4 pb-5">
          <span className="mb-1 flex items-center gap-1.5 text-[12px] font-medium tracking-wide text-muted uppercase"><Icon size={14} aria-hidden="true" />{KIND[t.kind].one}{t.mine && t.status !== "live" && <span className="ml-auto rounded-full bg-paper px-2 py-0.5 normal-case tracking-normal">{STATUS[t.status]}</span>}</span>
          <span className="display block truncate text-lg font-medium">{t.title}</span>
          {t.about && <span className="mt-0.5 line-clamp-2 text-sm text-muted">{t.about}</span>}
          <span className="mt-3 flex items-center gap-3 text-[13px]"><Stars value={t.stars} count={t.reviews} /><span className="text-muted">{t.uses} {t.uses === 1 ? "use" : "uses"}</span><span className="ml-auto truncate text-muted">by {t.mine ? "you" : t.author}</span></span>
        </span>
      </button>
    </li>
  );
}

export function TemplatesView() {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const words = useDeferredValue(q.trim());
  const query = `?${new URLSearchParams({ ...(filter === "all" ? {} : { kind: filter }), ...(words ? { q: words } : {}) })}`;
  const list = useTemplates(query);
  const [open, setOpen] = useState<string | null>(null);
  const mine = (list.data ?? []).filter((t) => t.mine);
  const others = (list.data ?? []).filter((t) => !t.mine);
  return (
    <>
      <PageHead title="Borrow what works" action={<ShareOne />}>Workflows, agents and looks other people have made and shared. Taking one gives you your own copy to change.</PageHead>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <div className="max-w-md flex-1"><Choice<Filter> label="Show" hideLabel value={filter} onChange={setFilter} options={[{ value: "all", label: "All" }, { value: "workflow", label: "Workflows" }, { value: "agent", label: "Agents" }, { value: "look", label: "Looks" }]} /></div>
        <label className="relative min-w-[200px] flex-1 sm:max-w-xs"><span className="sr-only">Search templates</span><Search size={17} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" aria-hidden="true" /><input type="search" className="input pl-11" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" /></label>
      </div>
      {list.isError ? <Problem onRetry={() => void list.refetch()}>{problem(list.error)}</Problem> : list.isPending ? <div className="grid place-items-center py-20"><Spinner /></div> : (
        <>
          {others.length === 0 ? <Empty title={words ? "Nothing matches that" : "Nothing shared here yet"}>{words ? "Try fewer words." : "Be the first: share a workflow, agent or look of yours."}</Empty> : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{others.map((t) => <Card key={t.id} t={t} onOpen={() => setOpen(t.id)} />)}</ul>
          )}
          {mine.length > 0 && (
            <section aria-labelledby="shared-by-you" className="mt-14">
              <h2 id="shared-by-you" className="mb-4 text-2xl">Shared by you</h2>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{mine.map((t) => <Card key={t.id} t={t} onOpen={() => setOpen(t.id)} />)}</ul>
            </section>
          )}
        </>
      )}
      <Detail id={open} onClose={() => setOpen(null)} />
    </>
  );
}

function Detail({ id, onClose }: { id: string | null; onClose: () => void }) {
  const say = useSay();
  const router = useRouter();
  const client = useQueryClient();
  const t = useTemplate(id);
  const [stars, setStars] = useState(0);
  const [text, setText] = useState("");
  const [why, setWhy] = useState("");
  const refresh = () => { for (const key of ["templates", "template"]) void client.invalidateQueries({ queryKey: [key] }); };
  const take = useMutation({
    mutationFn: () => api<{ kind: TemplateKind; id: string }>(`/templates/${id}/install`, { json: {} }),
    onSuccess: (made) => { for (const key of ["workflows", "agents", "looks", "templates"]) void client.invalidateQueries({ queryKey: [key] }); say("It is yours now"); router.push(KIND[made.kind].open(made.id)); }, onError: (e) => say(problem(e), "bad"),
  });
  const rate = useMutation({ mutationFn: () => api(`/templates/${id}/reviews`, { json: { stars, text: text.trim() } }), onSuccess: () => { say("Thanks"); setText(""); refresh(); }, onError: (e) => say(problem(e), "bad") });
  const report = useMutation({ mutationFn: () => api(`/templates/${id}/report`, { json: { why: why.trim() } }), onSuccess: () => { say("Thanks. We will look at it."); setWhy(""); }, onError: (e) => say(problem(e), "bad") });
  const remove = useMutation({ mutationFn: () => api(`/templates/${id}`, { method: "DELETE" }), onSuccess: () => { refresh(); onClose(); }, onError: (e) => say(problem(e), "bad") });
  const d = t.data;
  return (
    <Dialog open={id !== null} onClose={onClose} title={d?.title ?? "Template"} wide>
      {!d ? <div className="grid place-items-center py-16">{t.isError ? <Problem>{problem(t.error)}</Problem> : <Spinner />}</div> : (
        <div className="grid gap-6">
          <div className="light-table grid min-h-40 place-items-center overflow-x-auto rounded-3xl p-6"><Face t={d} big /></div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm"><Stars value={d.stars} count={d.reviews} /><span className="text-muted">{d.uses} {d.uses === 1 ? "use" : "uses"}</span><span className="text-muted">by {d.mine ? "you" : d.author}</span>{d.mine && <span className="rounded-full bg-paper px-2.5 py-0.5">{STATUS[d.status]}</span>}</div>
          {d.about && <p className="text-soft">{d.about}</p>}
          {d.kind === "agent" && typeof d.content.instructions === "string" && <details className="rounded-2xl bg-paper px-4 py-3 text-sm"><summary className="cursor-pointer font-medium">How it works</summary><p className="mt-2 whitespace-pre-line text-soft">{d.content.instructions}</p></details>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={take.isPending} onClick={() => take.mutate()}>{take.isPending && <Spinner label="Copying" />}Use this</button>
            {d.mine && <button type="button" className="btn btn-quiet" disabled={remove.isPending} onClick={() => remove.mutate()}><Trash2 size={17} />Take it down</button>}
          </div>
          {d.kind === "workflow" && <p className="-mt-3 text-[13px] text-muted">Web addresses, projects and the maker&apos;s own agents are left out. Fill those in after.</p>}
          {!d.mine && d.status === "live" && (
            <form onSubmit={(e: FormEvent) => { e.preventDefault(); rate.mutate(); }} className="grid gap-3 border-t border-line pt-5">
              <fieldset className="min-w-0"><legend className="mb-1 text-sm font-medium">Your rating</legend>
                <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="cursor-pointer rounded-lg p-1 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"><input type="radio" name="stars" value={n} className="sr-only" checked={stars === n} onChange={() => setStars(n)} aria-label={`${n} ${n === 1 ? "star" : "stars"}`} /><Star size={24} className={n <= stars ? "fill-[#f59e0b] text-[#f59e0b]" : "text-field"} aria-hidden="true" /></label>
                ))}</div>
              </fieldset>
              <Field label="A few words (optional)">{(ids) => <input {...ids} className="input" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
              <div><button type="submit" className="btn btn-plain" disabled={stars === 0 || rate.isPending}>Save rating</button></div>
            </form>
          )}
          {d.said.length > 0 && (
            <ul className="grid gap-3">{d.said.map((r, i) => <li key={i} className="text-sm"><span className="mr-2 inline-flex">{Array.from({ length: r.stars }, (_, k) => <Star key={k} size={13} className="fill-[#f59e0b] text-[#f59e0b]" aria-hidden="true" />)}</span><span className="sr-only">{r.stars} stars </span><span className="font-medium">{r.mine ? "You" : r.by}</span>{r.text && <p className="mt-0.5 text-soft">{r.text}</p>}</li>)}</ul>
          )}
          {!d.mine && (
            <details className="text-sm"><summary className="flex cursor-pointer items-center gap-1.5 text-muted"><Flag size={14} aria-hidden="true" />Something wrong with it?</summary>
              <form onSubmit={(e) => { e.preventDefault(); report.mutate(); }} className="mt-3 flex flex-wrap gap-2"><input className="input min-w-0 flex-1" maxLength={500} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="What is wrong" aria-label="What is wrong" /><button type="submit" className="btn btn-plain" disabled={why.trim().length < 3 || report.isPending}>Tell us</button></form>
            </details>
          )}
        </div>
      )}
    </Dialog>
  );
}

function ShareOne() {
  const say = useSay();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<TemplateKind>("workflow");
  const [sourceId, setSourceId] = useState("");
  const [title, setTitle] = useState("");
  const [about, setAbout] = useState("");
  const flows = useWorkflows();
  const agents = useAgents();
  const looks = useLooks();
  const sources = kind === "workflow" ? (flows.data ?? []).map((f) => ({ id: f.id, name: f.name })) : kind === "agent" ? (agents.data ?? []).filter((a) => a.mine).map((a) => ({ id: a.id, name: a.name })) : (looks.data ?? []).map((l) => ({ id: l.id, name: l.name }));
  const share = useMutation({
    mutationFn: () => api("/templates", { json: { kind, sourceId, title: title.trim(), about: about.trim() } }),
    onSuccess: () => { say("Shared. It shows to others once it has been checked."); setOpen(false); void client.invalidateQueries({ queryKey: ["templates"] }); }, onError: (e) => say(problem(e), "bad"),
  });
  const pick = (id: string) => { setSourceId(id); const found = sources.find((s) => s.id === id); if (found && !title) setTitle(found.name); };
  return (
    <>
      <button type="button" className="btn btn-plain" onClick={() => { setSourceId(""); setTitle(""); setAbout(""); setOpen(true); }}><Share2 size={17} />Share one of yours</button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Share with everyone">
        <form onSubmit={(e) => { e.preventDefault(); share.mutate(); }} className="grid gap-4">
          <Choice<TemplateKind> label="What" value={kind} onChange={(k) => { setKind(k); setSourceId(""); }} options={[{ value: "workflow", label: "Workflow" }, { value: "agent", label: "Agent" }, { value: "look", label: "Look" }]} />
          <Field label="Which one">{(ids) => (
            <select {...ids} className="input" required value={sourceId} onChange={(e) => pick(e.target.value)}>
              <option value="" disabled>{sources.length === 0 ? "You have none yet" : "Choose"}</option>
              {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}</Field>
          <Field label="Title">{(ids) => <input {...ids} className="input" required minLength={3} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
          <Field label="What it is good for">{(ids) => <textarea {...ids} className="input" rows={2} maxLength={400} value={about} onChange={(e) => setAbout(e.target.value)} />}</Field>
          <p className="rounded-2xl bg-paper px-4 py-3 text-[13px] text-soft">Only a copy is shared. Your projects, web addresses, answers you filled in, what an agent remembers and a look&apos;s pictures stay with you. We check each one before others see it.</p>
          <button type="submit" className="btn btn-primary" disabled={!sourceId || title.trim().length < 3 || share.isPending}>{share.isPending && <Spinner label="Sharing" />}Share it</button>
        </form>
      </Dialog>
    </>
  );
}

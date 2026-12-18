"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AudioLines, BadgeCheck, Bot, Clapperboard, Copy, Film, Image as ImageIcon, Lightbulb, Megaphone, PenLine, Pencil, Plus, Rows3, Search, Send, Tag, UserRound, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, problem, type Agent } from "@/client/api";
import { useAgents, useMe, useRuns } from "@/client/hooks";
import { Dialog, Field, Problem, Spinner } from "@/components/ui";
import { ReferencePicker } from "@/features/create/reference-picker";
import { PageHead } from "@/features/shell/shell";
import { AGENT_TOOLS, type AgentTool } from "@/lib/agents";
import { AgentForm, BLANK_AGENT } from "./agent-form";
import { RunList } from "./run-list";

export const AGENT_ICON: Record<string, LucideIcon> = { director: Lightbulb, researcher: Search, scriptwriter: PenLine, storyboard: Rows3, image: ImageIcon, video: Clapperboard, character: UserRound, sound: AudioLines, editor: Film, quality: BadgeCheck, brand: Tag, marketer: Megaphone, publisher: Send };
const TRY: Record<string, string> = {
  director: "A 30 second film for a new tea shop that feels like a rainy evening", researcher: "Read our site and list every fact we could use in an advert", scriptwriter: "A 20 second voiceover for our Diwali candle box", storyboard: "Draw five shots for a morning routine film", image: "A square picture of a brass lamp on a dark table", video: "Bring my newest picture to life with a slow push in", character: "Check the last four pictures of Asha look like the same person",
  sound: "A calm ten second music bed for a cooking clip", editor: "Join my last three clips with the newest music", quality: "Look at today's pictures and say which are ready", brand: "Check my last six pictures against the brand", marketer: "Plan posts for the candle box launch", publisher: "Write captions for the approved pictures",
};
const spendsOf = (a: Agent): boolean => a.tools.some((t) => AGENT_TOOLS[t as AgentTool]?.spends);

function Task({ agent, onClose, onCopy }: { agent: Agent; onClose: () => void; onCopy: () => void }) {
  const router = useRouter();
  const client = useQueryClient();
  const { data: me } = useMe();
  const [task, setTask] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [budget, setBudget] = useState(agent.budget);
  const spends = spendsOf(agent);
  const start = useMutation({ mutationFn: () => api<{ id: string }>(`/agents/${agent.id}/run`, { json: { task, files, budget: spends ? budget : 0 } }), onSuccess: ({ id }) => { void client.invalidateQueries({ queryKey: ["runs"] }); router.push(`/runs/${id}`); } });
  return (
    <Dialog open onClose={onClose} title={agent.name}>
      <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); start.mutate(); }}>
        <p className="-mt-2 text-muted">{agent.purpose}</p>
        <Field label="What should it do?">{(f) => <textarea {...f} className="input" rows={4} required minLength={3} maxLength={4000} value={task} placeholder={TRY[agent.id] ?? ""} onChange={(e) => setTask(e.target.value)} />}</Field>
        <div><p className="mb-1.5 text-sm font-medium">Pictures to work with</p><ReferencePicker ids={files} max={8} onChange={setFiles} hint="If it needs any" /></div>
        {spends && <Field label="Never spend more than" hint={`${agent.asks === "always" ? "It asks before each thing it makes." : agent.asks === "once" ? "It asks once, then carries on." : "It does not ask first."}${me ? ` You have ${me.balance} credits.` : ""}`}>{(f) => <input {...f} type="number" min={0} max={500} className="input nums" value={budget} onChange={(e) => setBudget(Math.min(500, Math.max(0, Math.round(Number(e.target.value)) || 0)))} />}</Field>}
        <details className="rounded-2xl bg-paper px-4 py-3"><summary className="text-sm font-medium">What it may do</summary><ul className="mt-2 grid gap-1 text-sm text-soft">{agent.tools.map((t) => <li key={t}>{AGENT_TOOLS[t as AgentTool]?.name}</li>)}</ul></details>
        {start.isError && <Problem>{problem(start.error)}</Problem>}
        <div className="flex flex-wrap gap-2"><button type="submit" disabled={start.isPending || start.isSuccess || task.trim().length < 3} className="btn btn-primary">{(start.isPending || start.isSuccess) && <Spinner label="Starting" />}Give it the task</button><button type="button" onClick={onCopy} className="btn btn-quiet">{agent.mine ? <><Pencil size={16} />Change it</> : <><Copy size={16} />Make my own version</>}</button></div>
      </form>
    </Dialog>
  );
}

export function AgentsView() {
  const { data, isPending, isError, error, refetch } = useAgents();
  const { data: runs } = useRuns();
  const [open, setOpen] = useState<Agent | null>(null);
  const [editing, setEditing] = useState<Agent | null>(null);
  const mine = data?.filter((a) => a.mine) ?? [];
  const ready = data?.filter((a) => !a.mine) ?? [];
  const work = runs?.filter((r) => r.type === "agent").slice(0, 5) ?? [];
  const row = (a: Agent) => { const Icon = AGENT_ICON[a.id] ?? Bot; return (
    <li key={a.id}><button type="button" onClick={() => setOpen(a)} className="group flex size-full items-start gap-4 rounded-[20px] px-4 py-4 text-left transition-colors hover:bg-paper"><span className={`grid size-12 shrink-0 place-items-center rounded-2xl transition-colors ${a.mine ? "bg-violet-wash text-violet-deep" : "bg-raised text-soft group-hover:bg-accent-wash group-hover:text-accent-deep"}`}><Icon size={22} /></span><span className="min-w-0"><span className="display block text-[17px] font-medium">{a.name}</span><span className="block text-sm text-muted">{a.purpose || "Your own agent"}</span><span className="mt-1 block text-[13px] text-muted">{spendsOf(a) ? `Up to ${a.budget} credits a task` : "Free"}</span></span></button></li>); };
  return (
    <>
      <PageHead title="Hand it to someone" action={<button type="button" onClick={() => setEditing(BLANK_AGENT)} className="btn btn-primary"><Plus size={18} />New agent</button>}>Each agent knows one job. Give it a task and it works through it, asking you before it spends anything.</PageHead>
      {isError && <Problem onRetry={() => void refetch()}>{problem(error)}</Problem>}
      {isPending && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="developing h-24 rounded-[20px]" />)}</div>}
      {mine.length > 0 && <section aria-labelledby="own" className="mb-10"><h2 id="own" className="mb-3 text-xl">Your own</h2><ul className="-mx-3 grid gap-1 sm:-mx-4 sm:grid-cols-2 lg:grid-cols-3">{mine.map(row)}</ul></section>}
      {ready.length > 0 && <section aria-labelledby="ready" className="mb-12">{mine.length > 0 && <h2 id="ready" className="mb-3 text-xl">Ready to go</h2>}<ul className="-mx-3 grid gap-1 sm:-mx-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Ready to go">{ready.map(row)}</ul></section>}
      {work.length > 0 && <section aria-labelledby="work"><h2 id="work" className="mb-3 text-xl">Lately</h2><RunList runs={work} /></section>}
      {open && <Task agent={open} onClose={() => setOpen(null)} onCopy={() => { setEditing(open.mine ? open : { ...open, name: `My ${open.name.toLowerCase()}` }); setOpen(null); }} />}
      {editing && <AgentForm agent={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

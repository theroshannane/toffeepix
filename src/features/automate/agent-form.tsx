"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, problem, type Agent } from "@/client/api";
import { Choice, Dialog, Field, Problem, Spinner, useSay } from "@/components/ui";
import { AGENT_TOOL_IDS, AGENT_TOOLS, type AgentTool } from "@/lib/agents";

export const BLANK_AGENT: Agent = { id: "", name: "", purpose: "", instructions: "", tools: ["find_files", "look"], budget: 20, asks: "always", memory: "", mine: false, version: 1 };
const ASKS = [{ value: "always" as const, label: "Every time" }, { value: "once" as const, label: "Once" }, { value: "never" as const, label: "Never" }];
const ASK_NOTE = { always: "It shows you the price before each thing it makes.", once: "It asks before the first thing, then carries on within the limit.", never: "It spends freely, up to the limit. It can never go past that without asking." };

/** Making or changing an agent of your own. `agent.id` is empty for a new one. */
export function AgentForm({ agent, onClose }: { agent: Agent; onClose: () => void }) {
  const client = useQueryClient();
  const say = useSay();
  const isNew = !agent.mine;
  const [form, setForm] = useState({ name: agent.name, purpose: agent.purpose, instructions: agent.instructions, tools: agent.tools, budget: agent.budget, asks: agent.asks, memory: agent.memory });
  const [asking, setAsking] = useState(false);
  const set = (next: Partial<typeof form>) => setForm((f) => ({ ...f, ...next }));
  const done = (text: string) => { void client.invalidateQueries({ queryKey: ["agents"] }); say(text); onClose(); };
  const save = useMutation({ mutationFn: () => api(isNew ? "/agents" : `/agents/${agent.id}`, { method: isNew ? "POST" : "PATCH", json: form }), onSuccess: () => done("Saved") });
  const remove = useMutation({ mutationFn: () => api(`/agents/${agent.id}`, { method: "DELETE" }), onSuccess: () => done("Deleted") });
  const spends = form.tools.some((t) => AGENT_TOOLS[t as AgentTool]?.spends);
  const toggle = (id: string) => set({ tools: form.tools.includes(id) ? form.tools.filter((t) => t !== id) : [...form.tools, id] });
  return (
    <Dialog open wide onClose={onClose} title={isNew ? "A new agent" : agent.name}>
      <form className="grid gap-x-8 gap-y-5 lg:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid content-start gap-5">
          <Field label="Name">{(f) => <input {...f} className="input" required maxLength={60} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Reel maker" />}</Field>
          <Field label="What it is for">{(f) => <input {...f} className="input" maxLength={200} value={form.purpose} onChange={(e) => set({ purpose: e.target.value })} placeholder="Turns a listing into three short reels" />}</Field>
          <Field label="How it should work" hint="Write it as you would for a new colleague: what good looks like, what to avoid, when to stop.">{(f) => <textarea {...f} className="input" rows={8} required minLength={10} maxLength={4000} value={form.instructions} onChange={(e) => set({ instructions: e.target.value })} />}</Field>
          {!isNew && <Field label="What it remembers" hint="It adds to this when it is told to. You can change or clear it.">{(f) => <textarea {...f} className="input" rows={3} maxLength={4000} value={form.memory} onChange={(e) => set({ memory: e.target.value })} placeholder="Nothing yet" />}</Field>}
        </div>
        <div className="grid content-start gap-5">
          <fieldset><legend className="mb-2 text-sm font-medium">What it may do</legend>
            <div className="grid gap-px overflow-hidden rounded-2xl border bg-line">{AGENT_TOOL_IDS.map((id) => <label key={id} className="flex cursor-pointer items-center gap-3 bg-surface px-4 py-2.5 transition-colors hover:bg-paper has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-accent"><input type="checkbox" className="size-5 accent-accent" checked={form.tools.includes(id)} onChange={() => toggle(id)} /><span className="min-w-0 flex-1 text-sm"><span className="font-medium">{AGENT_TOOLS[id].name}</span> <span className="text-muted">{AGENT_TOOLS[id].about}</span></span></label>)}</div>
          </fieldset>
          {spends && <>
            <div><Choice label="Ask before spending" value={form.asks} onChange={(asks) => set({ asks })} options={ASKS} /><p className="mt-1.5 text-[13px] text-muted">{ASK_NOTE[form.asks]}</p></div>
            <Field label="Most it may spend on one task">{(f) => <input {...f} type="number" min={0} max={500} className="input nums" value={form.budget} onChange={(e) => set({ budget: Math.min(500, Math.max(0, Math.round(Number(e.target.value)) || 0)) })} />}</Field>
          </>}
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:col-span-2">
          {(save.isError || remove.isError) && <div className="w-full"><Problem>{problem(save.error ?? remove.error)}</Problem></div>}
          <button type="submit" disabled={save.isPending} className="btn btn-primary">{save.isPending && <Spinner label="Saving" />}Save</button>
          {!isNew && (asking ? <span className="flex items-center gap-1 text-sm">Delete it?<button type="button" onClick={() => remove.mutate()} disabled={remove.isPending} className="btn btn-danger btn-small">Delete</button><button type="button" onClick={() => setAsking(false)} className="btn btn-quiet btn-small">Keep</button></span> : <button type="button" onClick={() => setAsking(true)} className="btn btn-danger">Delete</button>)}
        </div>
      </form>
    </Dialog>
  );
}

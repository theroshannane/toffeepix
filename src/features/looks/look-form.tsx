"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye, Plus, X } from "lucide-react";
import { useState } from "react";
import { api, problem, type Look } from "@/client/api";
import { Dialog, Field, Problem, Spinner, useSay } from "@/components/ui";
import { ReferencePicker } from "@/features/create/reference-picker";

type Draft = Omit<Look, "id">;
export const BLANK_LOOK: Draft = { name: "", words: "", colors: [], references: [] };
const MAX_COLORS = 6;

export function LookForm({ look, start, onClose }: { look: Look | null; start: Draft; onClose: () => void }) {
  const client = useQueryClient();
  const say = useSay();
  const [form, setForm] = useState<Draft>(look ?? start);
  const set = (change: Partial<Draft>) => setForm((f) => ({ ...f, ...change }));
  const done = (text: string) => { void client.invalidateQueries({ queryKey: ["looks"] }); say(text); onClose(); };
  const { name, words, colors, references } = form;
  const save = useMutation({ mutationFn: () => api(look ? `/looks/${look.id}` : "/looks", { method: look ? "PUT" : "POST", json: { name, words, colors, references } }), onSuccess: () => done("Look saved") });
  const remove = useMutation({ mutationFn: () => api(`/looks/${look!.id}`, { method: "DELETE" }), onSuccess: () => done("Look deleted"), onError: (e) => say(problem(e), "bad") });
  const read = useMutation({ mutationFn: () => api<Omit<Draft, "references">>("/looks/read", { json: { references } }), onSuccess: (r) => set({ words: r.words, colors: r.colors, ...(name ? {} : { name: r.name }) }), onError: (e) => say(problem(e), "bad") });
  return (
    <Dialog open onClose={onClose} title={look ? look.name : "New look"}>
      <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div>
          <p className="mb-1.5 text-sm font-medium">Pictures with this look</p>
          <ReferencePicker ids={references} max={3} onChange={(ids) => set({ references: ids })} hint="Up to three. New pictures copy their light, colour and mood, not what is in them." />
          {references.length > 0 && <button type="button" onClick={() => read.mutate()} disabled={read.isPending} className="btn btn-quiet btn-small mt-2 -ml-2 text-violet-deep">{read.isPending ? <Spinner label="Looking" /> : <Eye size={17} />}Describe it for me</button>}
        </div>
        <Field label="Name">{(ids) => <input {...ids} className="input" required maxLength={60} value={name} onChange={(e) => set({ name: e.target.value })} placeholder="Sunday morning" />}</Field>
        <Field label="In words" hint="Kind of photo, light, colour, lens, framing, mood.">{(ids) => <textarea {...ids} className="input" required rows={4} maxLength={800} value={words} onChange={(e) => set({ words: e.target.value })} placeholder="Soft window light from the left, muted greens, shallow focus, quiet and unposed" />}</Field>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Colours</legend>
          <div className="flex flex-wrap gap-2">
            {colors.map((color, i) => (
              <span key={i} className="relative size-11 overflow-hidden rounded-xl border border-line" style={{ background: color }}>
                <input type="color" value={color} aria-label={`Colour ${i + 1}`} onChange={(e) => set({ colors: colors.map((c, j) => (j === i ? e.target.value : c)) })} className="absolute inset-0 size-full cursor-pointer opacity-0" />
                <button type="button" onClick={() => set({ colors: colors.filter((_, j) => j !== i) })} aria-label={`Remove colour ${i + 1}`} className="absolute top-0 right-0 grid size-5 place-items-center rounded-bl-lg bg-ink/75 text-canvas"><X size={12} /></button>
              </span>
            ))}
            {colors.length < MAX_COLORS && <button type="button" onClick={() => set({ colors: [...colors, "#2563eb"] })} aria-label="Add a colour" className="grid size-11 place-items-center rounded-xl border border-dashed border-field text-muted hover:bg-paper"><Plus size={18} /></button>}
          </div>
        </fieldset>
        {save.isError && <Problem>{problem(save.error)}</Problem>}
        <div className="flex gap-2"><button type="submit" disabled={!name.trim() || words.trim().length < 3 || save.isPending} className="btn btn-primary flex-1">{save.isPending && <Spinner label="Saving" />}Save look</button>{look && <button type="button" onClick={() => remove.mutate()} disabled={remove.isPending} className="btn btn-danger">Delete</button>}</div>
      </form>
    </Dialog>
  );
}

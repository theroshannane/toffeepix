"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clapperboard, Image as ImageIcon, Undo2, WandSparkles } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { api, problem, type Estimate, type Job } from "@/client/api";
import { refreshWork, useCharacters, useLooks, useMe, useModels, useProjects } from "@/client/hooks";
import { Choice, Field, Problem, Spinner, Ticket, useSay } from "@/components/ui";
import { CharacterPicker } from "@/features/characters/character-picker";
import { QUALITIES, type Quality } from "@/lib/models";
import { AspectPicker } from "./aspect-picker";
import { QUALITY_HINT, QUALITY_LABEL } from "./labels";
import { ReferencePicker } from "./reference-picker";
import { modelsFor, optionsFor, settingsFrom, settle, type Kind, type Settings } from "./settings";

const MAX_PROMPT = 4000;

export function Composer({ start }: { start: string }) {
  const client = useQueryClient();
  const say = useSay();
  const [raw, setRaw] = useState<Settings>(() => settingsFrom(new URLSearchParams(start)));
  const [before, setBefore] = useState<string | null>(null);
  const attempt = useRef<string | null>(null);
  const { data: me } = useMe();
  const { data: status } = useModels();
  const { data: projects } = useProjects();
  const { data: cast } = useCharacters();
  const { data: looks } = useLooks();

  const models = modelsFor(raw.kind, status);
  const s = settle(raw, models);
  const options = optionsFor(models, s.modelId);
  // Any change is a new order, so it gets a new key. Pressing the button twice without changes is the same order.
  const set = (change: Partial<Settings>) => { attempt.current = null; setRaw({ ...s, ...change }); };

  const shape = { kind: s.kind, quality: s.quality, aspect: s.aspect, durationSec: s.kind === "video" ? s.durationSec : 0, count: s.count, ...(s.modelId ? { modelId: s.modelId } : {}) };
  // Characters bring their own pictures, so the model has to be one that takes them.
  const pictures = Math.min(s.kind === "video" ? 1 : 4, s.references.length + (cast ?? []).filter((c) => s.characterIds.includes(c.id)).reduce((sum, c) => sum + c.references.length, 0));
  const estimate = useQuery({ queryKey: ["estimate", shape, pictures, me?.balance], queryFn: () => api<Estimate>("/estimate", { json: { ...shape, references: pictures } }), placeholderData: keepPreviousData, enabled: models.length > 0 });
  const price = estimate.data;

  const make = useMutation({
    mutationFn: () => { attempt.current ??= crypto.randomUUID(); return api<Job[]>("/jobs", { json: { ...shape, prompt: s.prompt, references: s.references, characterIds: s.characterIds, lookId: s.lookId || null, projectId: s.projectId || null, idempotencyKey: attempt.current } }); },
    onSuccess: (jobs) => { attempt.current = null; say(jobs.length > 1 ? `Making ${jobs.length} ${s.kind}s` : `Making your ${s.kind}`); refreshWork(client); },
  });
  const improve = useMutation({ mutationFn: () => api<{ prompt: string }>("/prompt/improve", { json: { prompt: s.prompt, kind: s.kind } }), onSuccess: (r) => { setBefore(s.prompt); set({ prompt: r.prompt }); }, onError: (e) => say(problem(e), "bad") });

  const ready = s.prompt.trim().length >= 3;
  const submit = (e: FormEvent) => { e.preventDefault(); if (ready && price?.enough && !make.isPending) make.mutate(); };
  const noun = s.count > 1 ? `${s.count} ${s.kind}s` : s.kind;

  return (
    <form onSubmit={submit} className="card flex flex-col overflow-hidden lg:sticky lg:top-[76px] lg:max-h-[calc(100dvh-96px)]" aria-label="Create">
      <div className="flex min-h-0 flex-col gap-5 p-5 lg:overflow-y-auto">
      <Choice<Kind> label="What to make" hideLabel value={s.kind} onChange={(kind) => set({ kind, modelId: "", aspect: kind === "video" ? "16:9" : s.aspect })} options={[{ value: "image", label: <><ImageIcon size={17} />Image</> }, { value: "video", label: <><Clapperboard size={17} />Video</> }]} />

      <div>
        <label htmlFor="prompt" className="mb-1.5 block text-sm font-medium">Describe it</label>
        <textarea id="prompt" value={s.prompt} maxLength={MAX_PROMPT} rows={4} onChange={(e) => { setBefore(null); set({ prompt: e.target.value }); }} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit(e); }} className="input min-h-[104px]" placeholder={s.kind === "video" ? "A ceramic cup on a wet stone ledge, steam rising, the camera moves in slowly" : "A ceramic cup on a wet stone ledge, early morning light, soft focus behind"} />
        <div className="mt-1 flex items-center gap-1">
          <button type="button" onClick={() => improve.mutate()} disabled={!ready || improve.isPending} className="btn btn-quiet btn-small -ml-2 text-violet-deep">{improve.isPending ? <Spinner label="Improving" /> : <WandSparkles size={17} />}Improve wording</button>
          {before !== null && <button type="button" onClick={() => { set({ prompt: before }); setBefore(null); }} className="btn btn-quiet btn-small"><Undo2 size={16} />Undo</button>}
        </div>
      </div>

      {options.maxReferences > 0 && <ReferencePicker ids={s.references} max={options.maxReferences} onChange={(references) => set({ references })} hint={s.kind === "video" ? "The video starts from this picture." : `Up to ${options.maxReferences}. Say in your description what to keep or change.`} />}

      {looks && looks.length > 0 && <Field label="Look">{(ids) => <select {...ids} className="input" value={s.lookId} onChange={(e) => set({ lookId: e.target.value })}><option value="">No saved look</option>{looks.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>}</Field>}

      <CharacterPicker ids={s.characterIds} max={2} onChange={(characterIds) => set({ characterIds })} />

      <Choice<Quality> label="Quality" value={s.quality} onChange={(quality) => set({ quality, modelId: "" })} options={QUALITIES.map((q) => ({ value: q, label: QUALITY_LABEL[q], title: QUALITY_HINT[q] }))} />
      {options.aspects.length > 0 && <AspectPicker value={s.aspect} options={options.aspects} onChange={(aspect) => set({ aspect })} />}

      <div className="grid grid-cols-2 gap-4">
        {s.kind === "video" && options.durations.length > 0 && <Choice label="Length" value={String(s.durationSec)} onChange={(d) => set({ durationSec: Number(d) })} options={options.durations.map((d) => ({ value: String(d), label: `${d} s` }))} />}
        <div className={s.kind === "video" ? "" : "col-span-2"}><Choice label="How many" value={String(s.count)} onChange={(n) => set({ count: Number(n) })} options={(s.kind === "video" ? [1, 2] : [1, 2, 3, 4]).map((n) => ({ value: String(n), label: n }))} /></div>
      </div>

      <details className="group -my-1">
        <summary className="w-fit py-1 text-sm font-medium text-muted hover:text-ink">More options</summary>
        <div className="mt-3 flex flex-col gap-4">
          <Field label="Project">{(ids) => <select {...ids} className="input" value={s.projectId} onChange={(e) => set({ projectId: e.target.value })}><option value="">No project</option>{projects?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}</Field>
          <Field label="Model" hint={price?.model && !s.modelId ? `Now: ${price.model}. ${price.reason}` : undefined}>{(ids) => <select {...ids} className="input" value={s.modelId} onChange={(e) => set({ modelId: e.target.value })}><option value="">Choose for me</option>{models.map((m) => <option key={m.id} value={m.id}>{m.name}: {m.blurb.toLowerCase()}</option>)}</select>}</Field>
        </div>
      </details>
      </div>

      <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-white p-5 pt-4">
        <Ticket credits={price ? price.total : null} label={price?.model ? (s.count > 1 ? `${price.credits} each, ${price.model}` : price.model) : "Working out the price"} note={!price ? "One moment" : price.enough ? `Leaves you ${price.balance - price.total} of ${price.balance}` : `You have ${price.balance}`} />
        {make.isError && <Problem>{problem(make.error)}</Problem>}
        {estimate.isError && <Problem onRetry={() => void estimate.refetch()}>{problem(estimate.error)}</Problem>}
        {status && models.length === 0 ? <Problem>No {s.kind} model is connected yet.</Problem>
          : price && !price.enough && price.model ? <Link href="/billing" className="btn btn-primary">Add credits</Link>
          : <button type="submit" disabled={!ready || !price?.enough || make.isPending} className="btn btn-primary min-h-[50px] text-base">{make.isPending ? <Spinner label="Starting" /> : null}Make {noun}</button>}
        <p className="text-center text-[13px] text-muted">If it fails, every credit comes back.</p>
      </div>
    </form>
  );
}

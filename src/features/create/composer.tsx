"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Clapperboard, Cpu, Image as ImageIcon, Sparkle, Undo2, WandSparkles } from "lucide-react";
import { use, useRef, useState, type FormEvent } from "react";
import { api, problem, type Estimate, type Job } from "@/client/api";
import { refreshWork, useCharacters, useLooks, useMe, useModels, useProjects } from "@/client/hooks";
import { Choice, Field, GuestContext, Problem, Spinner, useSay } from "@/components/ui";
import { CharacterPicker } from "@/features/characters/character-picker";
import { QUALITIES, type Quality } from "@/lib/models";
import { PLANS } from "@/lib/plans";
import { AspectPicker } from "./aspect-picker";
import { QUALITY_HINT, QUALITY_LABEL } from "./labels";
import { ReferencePicker } from "./reference-picker";
import { modelsFor, optionsFor, settingsFrom, settle, type Kind, type Settings } from "./settings";
import { NotEnoughCredits } from "@/features/account/not-enough-credits";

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
  const isGuest = use(GuestContext);
  const chosen = models.find((m) => m.id === s.modelId);
  const shownModel = chosen?.name ?? price?.model ?? "Best for the price";
  const why = chosen?.blurb ?? (price?.model ? price.reason : "We pick the model that fits your settings, and show the price first.");
  const balanceNote = !price ? "Working out the price" : isGuest ? (price.total <= PLANS.free.credits ? `Free with the ${PLANS.free.credits} credits you get on sign-up` : `You get ${PLANS.free.credits} free credits on sign-up`) : price.enough ? `Leaves you ${price.balance - price.total} of ${price.balance} credits` : `You have ${price.balance} credits, so lower the quality or make fewer`;

  return (
    <form onSubmit={submit} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface lg:sticky lg:top-[68px] lg:h-[calc(100dvh-80px)]" aria-label="Create">
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 lg:overflow-y-auto [&>*]:shrink-0">
      <Choice<Kind> label="What to make" hideLabel value={s.kind} onChange={(kind) => set({ kind, modelId: "", aspect: kind === "video" ? "16:9" : s.aspect })} options={[{ value: "image", label: <><ImageIcon size={17} />Image</> }, { value: "video", label: <><Clapperboard size={17} />Video</> }]} />

      <div className="relative isolate flex h-[128px] flex-col justify-end overflow-hidden rounded-xl p-4 ring-1 ring-line">
        <img src={s.kind === "video" ? "/frames/05.webp" : "/frames/03.webp"} alt="" className="absolute inset-0 -z-10 size-full object-cover opacity-45" />
        <span className="absolute inset-0 -z-10 bg-gradient-to-t from-surface via-surface/70 to-transparent" aria-hidden="true" />
        <p className="caps truncate text-[22px] text-accent" aria-live="polite">{shownModel}</p>
        <p className="mt-1 line-clamp-2 text-[13px] text-soft">{why}</p>
      </div>

      <label className="relative flex min-h-[58px] items-center gap-3 rounded-xl bg-raised px-3 ring-1 ring-line transition-colors hover:bg-hover has-focus-visible:outline-2 has-focus-visible:outline-accent">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/6 text-soft ring-1 ring-line" aria-hidden="true"><Cpu size={18} /></span>
        <span className="min-w-0 flex-1"><span className="block text-[12px] text-muted">Model</span><span className="block truncate text-[15px] font-medium">{chosen ? chosen.name : "Choose for me"}</span></span>
        <ChevronRight size={18} className="text-muted" aria-hidden="true" />
        <select aria-label="Model" className="absolute inset-0 cursor-pointer opacity-0" value={s.modelId} onChange={(e) => set({ modelId: e.target.value })}><option value="">Choose for me</option>{models.map((m) => <option key={m.id} value={m.id}>{m.name}{m.open ? " (open source)" : ""}: {m.blurb.toLowerCase()}</option>)}</select>
      </label>

      {options.maxReferences > 0 && (
        <div className="rounded-xl border border-dashed border-field p-3">
          <p className="mb-2 flex items-center justify-between text-sm font-medium">References<span className="rounded-md bg-white/6 px-1.5 py-0.5 text-[11px] font-medium text-muted">Optional</span></p>
          <ReferencePicker ids={s.references} max={options.maxReferences} onChange={(references) => set({ references })} hint={s.kind === "video" ? "The video starts from this picture." : `Up to ${options.maxReferences}. Say in your description what to keep or change.`} />
        </div>
      )}

      <div className="rounded-xl bg-raised p-3 ring-1 ring-line focus-within:ring-accent/60">
        <label htmlFor="prompt" className="block text-sm font-medium">Prompt</label>
        <textarea id="prompt" value={s.prompt} maxLength={MAX_PROMPT} rows={4} onChange={(e) => { setBefore(null); set({ prompt: e.target.value }); }} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit(e); }} className="mt-1 min-h-[96px] w-full resize-none bg-transparent text-[15px] leading-relaxed outline-none" placeholder={s.kind === "video" ? "A ceramic cup on a wet stone ledge, steam rising, the camera moves in slowly" : "A ceramic cup on a wet stone ledge, early morning light, soft focus behind"} />
        <div className="-mb-1 flex items-center gap-1">
          <button type="button" onClick={() => improve.mutate()} disabled={!ready || improve.isPending} className="btn btn-quiet btn-small -ml-2 text-violet-deep">{improve.isPending ? <Spinner label="Improving" /> : <WandSparkles size={16} />}Improve wording</button>
          {before !== null && <button type="button" onClick={() => { set({ prompt: before }); setBefore(null); }} className="btn btn-quiet btn-small"><Undo2 size={16} />Undo</button>}
        </div>
      </div>

      {looks && looks.length > 0 && <Field label="Look">{(ids) => <select {...ids} className="input" value={s.lookId} onChange={(e) => set({ lookId: e.target.value })}><option value="">No saved look</option>{looks.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>}</Field>}

      <CharacterPicker ids={s.characterIds} max={2} onChange={(characterIds) => set({ characterIds })} />

      <Choice<Quality> label="Quality" value={s.quality} onChange={(quality) => set({ quality, modelId: "" })} options={QUALITIES.map((q) => ({ value: q, label: QUALITY_LABEL[q], title: QUALITY_HINT[q] }))} />
      {options.aspects.length > 0 && <AspectPicker value={s.aspect} options={options.aspects} onChange={(aspect) => set({ aspect })} />}

      <div className="grid grid-cols-2 gap-3">
        {s.kind === "video" && options.durations.length > 0 && <Choice label="Length" value={String(s.durationSec)} onChange={(d) => set({ durationSec: Number(d) })} options={options.durations.map((d) => ({ value: String(d), label: `${d} s` }))} />}
        <div className={s.kind === "video" ? "" : "col-span-2"}><Choice label="How many" value={String(s.count)} onChange={(n) => set({ count: Number(n) })} options={(s.kind === "video" ? [1, 2] : [1, 2, 3, 4]).map((n) => ({ value: String(n), label: n }))} /></div>
      </div>

      <details className="group">
        <summary className="w-fit py-1 text-sm font-medium text-muted hover:text-ink">More options</summary>
        <div className="mt-3"><Field label="Project">{(ids) => <select {...ids} className="input" value={s.projectId} onChange={(e) => set({ projectId: e.target.value })}><option value="">No project</option>{projects?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}</Field></div>
      </details>
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t border-line p-3">
        {make.isError && <Problem>{problem(make.error)}</Problem>}
        {estimate.isError && <Problem onRetry={() => void estimate.refetch()}>{problem(estimate.error)}</Problem>}
        {status && models.length === 0 ? <Problem>No {s.kind} model is connected yet.</Problem>
          : price && !price.enough && price.model ? <NotEnoughCredits need={price.total} have={price.balance} hint={false} className="btn btn-primary min-h-[54px] w-full text-base" />
          : <button type="submit" disabled={!ready || !price?.enough || make.isPending} className="btn btn-primary min-h-[54px] w-full text-base">
              {make.isPending && <Spinner label="Starting" />}<span className="capitalize">Make {noun}</span>
              <span className="nums ml-1 inline-flex items-center gap-1 rounded-md bg-black/12 px-2 py-0.5 text-[15px]" aria-label={price ? `${price.total} credits` : "Price loading"}><Sparkle size={14} className="fill-current" aria-hidden="true" />{price ? price.total : "..."}</span>
            </button>}
        <p className="nums text-center text-[12.5px] text-muted">{balanceNote}. If it fails, every credit comes back.</p>
      </div>
    </form>
  );
}

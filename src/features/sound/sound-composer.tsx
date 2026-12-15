"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AudioLines, Mic, Music } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { api, problem, type Job, type SoundEstimate } from "@/client/api";
import { refreshWork, useMe, useProjects } from "@/client/hooks";
import { Choice, Field, Problem, Spinner, Ticket, useSay } from "@/components/ui";
import { inCredits } from "@/features/gallery/frames";
import type { AudioUse, Quality } from "@/lib/models";
import { DEFAULT_VOICE, MAX_TEXT, readDialogue } from "@/lib/sound";
import { LENGTHS, MUSIC_TAGS, soundFrom, soundText, switchTo, type SoundSettings } from "./settings";
import { VoiceSelect } from "./voice-select";
import { NotEnoughCredits } from "@/features/account/not-enough-credits";

const ASK: Record<AudioUse, { label: string; hint: string; make: string }> = {
  voice: { label: "What should it say?", hint: "Welcome home. The kettle is on, and the rain can wait outside.", make: "Make the voice" },
  music: { label: "Describe the music", hint: "A slow piano tune that builds into something hopeful", make: "Make the music" },
  sound: { label: "Describe the sound", hint: "Small waves on a pebble beach, a gull far away", make: "Make the sound" },
};
const TWO_VOICES = "Asha: Have you seen the new place by the lake?\nBen: Not yet. Is it any good?";

export function SoundComposer({ start }: { start: string }) {
  const client = useQueryClient();
  const say = useSay();
  const [s, setRaw] = useState<SoundSettings>(() => soundFrom(new URLSearchParams(start)));
  const [projectId, setProjectId] = useState("");
  const attempt = useRef<string | null>(null);
  const { data: me } = useMe();
  const { data: projects } = useProjects();
  const set = (change: Partial<SoundSettings>) => { attempt.current = null; setRaw({ ...s, ...change }); };

  const text = soundText(s);
  const lengths = s.quality === "premium" ? [] : LENGTHS[s.use];
  const order = { use: s.use, quality: s.quality, text, voices: s.use === "voice" ? s.voices : [], style: s.style, durationSec: s.durationSec, loop: s.loop };
  // The price of a voice moves with its length, so it is asked for in steps of ten letters.
  const sized = { ...order, text: "x".repeat(Math.min(3000, Math.ceil(text.length / 10) * 10)) };
  const estimate = useQuery({ queryKey: ["sound-estimate", s.use, s.quality, s.use === "voice" ? sized.text.length : 0, s.durationSec, me?.balance], queryFn: () => api<SoundEstimate>("/sound/estimate", { json: { ...sized, voices: [] } }), placeholderData: keepPreviousData });
  const price = estimate.data;

  const make = useMutation({
    mutationFn: () => { attempt.current ??= crypto.randomUUID(); return api<Job>("/sound", { json: { ...order, projectId: projectId || null, idempotencyKey: attempt.current } }); },
    onSuccess: () => { attempt.current = null; say("Making it now"); refreshWork(client); },
  });

  const isPair = s.use === "voice" && s.voices.length === 2;
  const needsNames = isPair && text.length > 0 && !readDialogue(text);
  const tooLong = text.length > MAX_TEXT[s.use];
  const ready = text.length >= 2 && !needsNames && !tooLong;
  const submit = (e: FormEvent) => { e.preventDefault(); if (ready && price?.enough && !make.isPending) make.mutate(); };
  const toggle = (tag: string) => set({ tags: s.tags.includes(tag) ? s.tags.filter((t) => t !== tag) : [...s.tags, tag] });

  return (
    <form onSubmit={submit} className="card flex flex-col overflow-hidden lg:sticky lg:top-[76px] lg:max-h-[calc(100dvh-96px)]" aria-label="Make a sound">
      <div className="flex min-h-0 flex-col gap-5 p-5 lg:overflow-y-auto">
        <Choice<AudioUse> label="What to make" hideLabel value={s.use} onChange={(use) => { attempt.current = null; setRaw(switchTo(s, use)); }} options={[{ value: "voice", label: <><Mic size={17} />Voice</> }, { value: "music", label: <><Music size={17} />Music</> }, { value: "sound", label: <><AudioLines size={17} />Effect</> }]} />

        {s.use === "voice" && <Choice label="Who speaks" hideLabel value={isPair ? "two" : "one"} onChange={(n) => set({ voices: n === "two" ? [s.voices[0] ?? DEFAULT_VOICE, "Charon"] : s.voices.slice(0, 1) })} options={[{ value: "one", label: "One voice" }, { value: "two", label: "Two people talking" }]} />}

        <div>
          <label htmlFor="sound-text" className="mb-1.5 block text-sm font-medium">{ASK[s.use].label}</label>
          <textarea id="sound-text" aria-describedby="sound-count" className="input min-h-[120px]" rows={s.use === "voice" ? 6 : 3} value={s.text} onChange={(e) => set({ text: e.target.value })} placeholder={isPair ? TWO_VOICES : ASK[s.use].hint} />
          <p id="sound-count" className={`nums mt-1.5 text-[13px] ${tooLong || needsNames ? "text-red-deep" : "text-muted"}`}>{needsNames ? "Start each line with a name, like \"Asha: Hello\". Use two names." : isPair && text === "" ? "Start each line with a name." : `${text.length} of ${MAX_TEXT[s.use]}`}</p>
        </div>

        {s.use === "voice" && (
          <>
            <div className={isPair ? "grid grid-cols-2 gap-4" : ""}>
              <VoiceSelect label={isPair ? "First voice" : "Voice"} value={s.voices[0] ?? DEFAULT_VOICE} onChange={(id) => set({ voices: [id, ...s.voices.slice(1)] })} />
              {isPair && <VoiceSelect label="Second voice" value={s.voices[1]!} onChange={(id) => set({ voices: [s.voices[0]!, id] })} />}
            </div>
            <Field label="How should it sound? (optional)">{(ids) => <input {...ids} className="input" maxLength={300} value={s.style} onChange={(e) => set({ style: e.target.value })} placeholder="Warm and unhurried" />}</Field>
          </>
        )}

        {s.use === "music" && Object.entries(MUSIC_TAGS).map(([name, tags]) => (
          <fieldset key={name} className="min-w-0"><legend className="mb-1.5 text-sm font-medium">{name}</legend>
            <div className="flex flex-wrap gap-1.5">{tags.map((tag) => <label key={tag} className="cursor-pointer rounded-full border border-line px-3 py-1.5 text-[13px] transition-colors hover:border-field has-checked:border-accent has-checked:bg-accent-wash has-checked:text-accent-deep has-focus-visible:outline-2 has-focus-visible:outline-accent"><input type="checkbox" className="sr-only" checked={s.tags.includes(tag)} onChange={() => toggle(tag)} />{tag}</label>)}</div>
          </fieldset>
        ))}

        {s.use !== "sound" && <Choice<Quality> label="Quality" value={s.quality} onChange={(quality) => set({ quality })} options={[{ value: "standard", label: "Standard" }, { value: "premium", label: "Best" }]} />}
        {lengths.length > 0 && <Choice label="Length" value={String(s.durationSec)} onChange={(d) => set({ durationSec: Number(d) })} options={lengths.map((d) => ({ value: String(d), label: d < 60 ? `${d} s` : `${d / 60} min` }))} />}
        {s.use === "music" && s.quality === "premium" && <p className="-mt-2 text-[13px] text-muted">A full song that can have singing. The model picks the length.</p>}
        {s.use === "sound" && <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-[18px] accent-accent" checked={s.loop} onChange={(e) => set({ loop: e.target.checked })} />Make it loop</label>}
        {projects && projects.length > 0 && <Field label="Project">{(ids) => <select {...ids} className="input" value={projectId} onChange={(e) => { attempt.current = null; setProjectId(e.target.value); }}><option value="">No project</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}</Field>}
      </div>

      <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface p-5 pt-4">
        <Ticket credits={price ? price.credits : null} label={price?.model ?? "Working out the price"} note={!price ? "One moment" : price.enough ? `Leaves you ${price.balance - price.credits} of ${price.balance}` : `You have ${price.balance}`} />
        {make.isError && <Problem>{problem(make.error)}</Problem>}
        {estimate.isError && <Problem onRetry={() => void estimate.refetch()}>{problem(estimate.error)}</Problem>}
        {price && !price.model ? <Problem>No model for this is connected yet.</Problem>
          : price && !price.enough ? <NotEnoughCredits need={price.credits} have={price.balance} />
          : <button type="submit" disabled={!ready || !price || make.isPending} className="btn btn-primary min-h-[50px] text-base">{make.isPending && <Spinner label="Starting" />}{ASK[s.use].make}{price ? <span className="sr-only">, {inCredits(price.credits)}</span> : null}</button>}
        <p className="text-center text-[13px] text-muted">{price?.rights || "If it fails, every credit comes back."}</p>
      </div>
    </form>
  );
}

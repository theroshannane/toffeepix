"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Music, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, problem, type Film } from "@/client/api";
import { Choice, Field, useSay } from "@/components/ui";
import { QUALITY_LABEL } from "@/features/create/labels";
import { SoundPicker } from "@/features/sound/sound-picker";
import { VoiceSelect } from "@/features/sound/voice-select";
import { STYLES, type StyleId } from "@/lib/film";
import { QUALITIES, type Quality } from "@/lib/models";
import type { FilmEdit } from "./use-film";

const LOUDNESS = { off: 0, soft: 0.18, medium: 0.3, loud: 0.5 } as const;
type Loudness = keyof typeof LOUDNESS;
const loudnessOf = (v: number): Loudness => (v === 0 ? "off" : v < 0.24 ? "soft" : v < 0.4 ? "medium" : "loud");

export function FilmSettings({ film, edit }: { film: Film; edit: (change: FilmEdit) => void }) {
  const router = useRouter();
  const client = useQueryClient();
  const say = useSay();
  const { content } = film;
  const [words, setWords] = useState({ title: film.title, look: content.look, prompt: content.music.prompt });
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState(false);
  const remove = useMutation({ mutationFn: () => api(`/films/${film.id}`, { method: "DELETE" }), onSuccess: () => { void client.invalidateQueries({ queryKey: ["films"] }); router.push("/film"); }, onError: (e) => say(problem(e), "bad") });
  const set = (change: Partial<typeof words>) => setWords({ ...words, ...change });
  const music = (change: Partial<typeof content.music>) => edit({ music: { ...content.music, ...change } });
  const tick = (label: string, checked: boolean, onChange: (on: boolean) => void) => <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-[18px] accent-accent" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>;

  return (
    <details className="card p-5">
      <summary className="justify-between font-medium">Film settings</summary>
      <div className="mt-5 flex flex-col gap-5">
        <Field label="Title">{(ids) => <input {...ids} className="input" maxLength={120} value={words.title} onChange={(e) => set({ title: e.target.value })} onBlur={() => { const title = words.title.trim(); if (!title) set({ title: film.title }); else if (title !== film.title) edit({ title }); }} />}</Field>
        <Field label="Style">{(ids) => <select {...ids} className="input" value={content.style} onChange={(e) => edit({ style: e.target.value as StyleId })}>{STYLES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}</Field>
        <Field label="The look" hint="Every shot is told this, so they match.">{(ids) => <textarea {...ids} className="input" rows={3} maxLength={600} value={words.look} onChange={(e) => set({ look: e.target.value })} onBlur={() => { if (words.look.trim() !== content.look) edit({ look: words.look.trim() }); }} />}</Field>
        <Choice<Quality> label="Quality" value={content.quality} onChange={(quality) => edit({ quality })} options={QUALITIES.map((q) => ({ value: q, label: QUALITY_LABEL[q] }))} />
        <VoiceSelect label="Narrator" value={content.voice} onChange={(voice) => edit({ voice: voice as typeof content.voice })} none="Nobody speaks" />
        <Choice<Loudness> label="Music volume" value={loudnessOf(content.music.volume)} onChange={(l) => music({ volume: LOUDNESS[l] })} options={[{ value: "off", label: "Off" }, { value: "soft", label: "Soft" }, { value: "medium", label: "Medium" }, { value: "loud", label: "Loud" }]} />
        <div>
          <Field label="Music">{(ids) => <input {...ids} className="input" maxLength={600} disabled={content.music.assetId !== null} value={words.prompt} onChange={(e) => set({ prompt: e.target.value })} onBlur={() => { if (words.prompt.trim() !== content.music.prompt) music({ prompt: words.prompt.trim() }); }} />}</Field>
          {content.music.assetId
            ? <button type="button" onClick={() => music({ assetId: null })} className="btn btn-quiet btn-small mt-2"><X size={16} />Stop using my own music</button>
            : <button type="button" onClick={() => setPicking(true)} className="btn btn-quiet btn-small mt-2"><Music size={16} />Use music I already have</button>}
        </div>
        {tick("Show the spoken lines as captions", content.captions, (captions) => edit({ captions }))}
        {tick("Keep the sound that comes with each clip", content.keepSound, (keepSound) => edit({ keepSound }))}
        {asking
          ? <span className="flex flex-wrap items-center gap-1 text-sm">Delete this film? Its pictures stay in your library.<button type="button" className="btn btn-danger btn-small" disabled={remove.isPending} onClick={() => remove.mutate()}>Delete</button><button type="button" className="btn btn-quiet btn-small" onClick={() => setAsking(false)}>Keep</button></span>
          : <button type="button" className="btn btn-danger btn-small w-fit" onClick={() => setAsking(true)}><Trash2 size={16} />Delete film</button>}
      </div>
      {picking && <SoundPicker title="Choose the music" onPick={(asset) => { music({ assetId: asset.id, volume: content.music.volume || LOUDNESS.medium }); setPicking(false); }} onClose={() => setPicking(false)} />}
    </details>
  );
}

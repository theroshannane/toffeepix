"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { WaitNote } from "@/features/plans/wait-note";
import { api, problem } from "@/client/api";
import { Choice, Field, Problem, Spinner } from "@/components/ui";
import { CharacterPicker } from "@/features/characters/character-picker";
import { QUALITY_LABEL } from "@/features/create/labels";
import { VoiceSelect } from "@/features/sound/voice-select";
import { FILM_ASPECTS, FILM_LENGTHS, LANGUAGES, STYLES, type StyleId } from "@/lib/film";
import { QUALITIES, type Quality } from "@/lib/models";
import { DEFAULT_VOICE } from "@/lib/sound";
import { ColourScript } from "./style-chips";

const SHAPE = { "16:9": "Wide", "9:16": "Tall", "1:1": "Square" } as const;
type FilmAspect = (typeof FILM_ASPECTS)[number];

/** An idea or a script in. A shot list out, before anything is spent. */
export function FilmForm({ character, idea: given = "" }: { character: string; idea?: string }) {
  const router = useRouter();
  const client = useQueryClient();
  const [idea, setIdea] = useState(given);
  const [style, setStyle] = useState<StyleId>("documentary");
  const [aspect, setAspect] = useState<FilmAspect>("16:9");
  const [seconds, setSeconds] = useState("30");
  const [quality, setQuality] = useState<Quality>("standard");
  const [voice, setVoice] = useState<string>(DEFAULT_VOICE);
  const [language, setLanguage] = useState<string>("English");
  const [characterIds, setCharacterIds] = useState<string[]>(character ? [character] : []);
  const draft = useMutation({
    mutationFn: () => api<{ id: string }>("/films", { json: { idea, style, aspect, seconds: Number(seconds), quality, voice, language, characterIds } }),
    onSuccess: ({ id }) => { void client.invalidateQueries({ queryKey: ["films"] }); router.push(`/film/${id}`); },
  });
  const busy = draft.isPending || draft.isSuccess;
  const submit = (e: FormEvent) => { e.preventDefault(); if (!busy && idea.trim().length >= 10) draft.mutate(); };

  return (
    <form onSubmit={submit} className="rounded-[28px] bg-[linear-gradient(160deg,rgb(169_139_255/12%),rgb(255_178_31/6%)_55%,transparent)] p-2 shadow-rest ring-1 ring-line" aria-label="Plan a film">
      <div className="rounded-[21px] bg-surface p-4 shadow-rest sm:p-6">
        <label htmlFor="idea" className="display text-lg font-medium">What is the film about?</label>
        <textarea id="idea" value={idea} onChange={(e) => setIdea(e.target.value)} maxLength={6000} rows={4} placeholder="A potter opens her studio at dawn and makes one perfect cup. Or paste a script." className="mt-1 block w-full resize-y border-0 bg-transparent text-[17px] leading-relaxed outline-none" />
        <fieldset className="mt-5 min-w-0">
          <legend className="mb-2 text-sm font-medium">Style</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STYLES.map((s) => (
              <label key={s.id} className="flex min-w-0 cursor-pointer items-center gap-2 rounded-2xl border border-line p-2 sm:gap-3 sm:pr-3 transition-colors hover:border-field has-checked:border-violet has-checked:bg-violet-wash has-focus-visible:outline-2 has-focus-visible:outline-accent">
                <input type="radio" name="style" value={s.id} checked={style === s.id} onChange={() => setStyle(s.id)} className="sr-only" />
                <ColourScript style={s.id} className="h-11 w-6 shrink-0 sm:w-11" />
                <span className="min-w-0 leading-tight"><span className="block text-[13px] font-medium sm:text-sm">{s.name}</span><span className="block text-[12px] text-soft sm:text-[13px]">{s.note}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Choice<FilmAspect> label="Shape" value={aspect} onChange={setAspect} options={FILM_ASPECTS.map((a) => ({ value: a, label: SHAPE[a], title: a }))} />
          <Choice label="Length" value={seconds} onChange={setSeconds} options={FILM_LENGTHS.map((n) => ({ value: String(n), label: n === 60 ? "1 min" : `${n} s` }))} />
          <VoiceSelect label="Narrator" value={voice} onChange={setVoice} none="Nobody speaks" />
          <Field label="Spoken in">{(ids) => <select {...ids} className="input" value={language} disabled={voice === ""} onChange={(e) => setLanguage(e.target.value)}>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select>}</Field>
          <Choice<Quality> label="Quality" value={quality} onChange={setQuality} options={QUALITIES.map((q) => ({ value: q, label: QUALITY_LABEL[q] }))} />
        </div>
        <div className="mt-5"><CharacterPicker ids={characterIds} max={4} onChange={setCharacterIds} invite /></div>
      </div>
      <div className="flex flex-col gap-3 px-3 pt-3 pb-2 sm:flex-row sm:items-center sm:justify-between">
        {busy ? <WaitNote doing="Writing the shot list" className="text-sm text-soft" /> : <p role="status" className="text-sm text-soft">Planning is free. You see the price of every shot first.</p>}
        <button type="submit" disabled={busy || idea.trim().length < 10} className="btn btn-violet">{busy ? <><Spinner label="Planning" />Writing the shot list</> : <>Plan the film<ArrowRight size={18} /></>}</button>
      </div>
      {draft.isError && <div className="px-3 pb-3"><Problem>{problem(draft.error)}</Problem></div>}
    </form>
  );
}

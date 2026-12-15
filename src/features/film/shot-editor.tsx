"use client";

import { ArrowLeft, ArrowRight, Copy, Eye, EyeOff, Film as FilmIcon, Mic, Pencil } from "lucide-react";
import { useState } from "react";
import { fileUrl, type Film } from "@/client/api";
import { useCharacters } from "@/client/hooks";
import { Choice, Field, Problem } from "@/components/ui";
import { CharacterPicker } from "@/features/characters/character-picker";
import { inCredits } from "@/features/gallery/frames";
import { Waveform } from "@/features/sound/waveform";
import { MAX_SHOTS, type Price, type Shot } from "@/lib/film";
import type { MakeOrder, ShotView } from "./use-film";

interface Props { film: Film; view: ShotView; making: boolean; isFirst: boolean; isLast: boolean; onChange: (next: Partial<Shot>) => void; onMove: (by: -1 | 1) => void; onCopy: () => void; onMake: (order: MakeOrder) => void }
type Words = "title" | "scene" | "action" | "camera" | "light" | "line";
const SHORTEST: Partial<Record<Words, number>> = { title: 1, action: 3 };

const cost = (price: Price | null, n = 1) => (price ? inCredits(price.credits * n) : "not connected");

export function ShotEditor({ film, view, making, isFirst, isLast, onChange, onMove, onCopy, onMake }: Props) {
  const { shot, number, state, voice } = view;
  const { data: cast } = useCharacters();
  const price = film.prices.shots[shot.id] ?? { frame: null, take: null, line: null };
  const running = (part: "frame" | "take" | "line") => state.running.includes(part) || making;
  const order = (what: MakeOrder["what"], total: number) => onMake({ what, shotIds: [shot.id], total });

  return (
    <section aria-label={`Shot ${number}`} className="card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <h2 className="mr-auto text-xl"><span className="nums text-muted">{number}</span> {shot.title}</h2>
        <button type="button" onClick={() => onMove(-1)} disabled={isFirst} aria-label="Move earlier" className="btn btn-quiet btn-icon"><ArrowLeft size={18} /></button>
        <button type="button" onClick={() => onMove(1)} disabled={isLast} aria-label="Move later" className="btn btn-quiet btn-icon"><ArrowRight size={18} /></button>
        <button type="button" onClick={onCopy} disabled={film.content.shots.length >= MAX_SHOTS} aria-label="Copy this shot" className="btn btn-quiet btn-icon"><Copy size={18} /></button>
        <button type="button" onClick={() => onChange({ include: !shot.include })} className="btn btn-quiet btn-small">{shot.include ? <><EyeOff size={17} />Leave out</> : <><Eye size={17} />Put back</>}</button>
      </div>

      {shot.include ? (
        <>
          <div className="mb-5 flex flex-wrap gap-2">
            <button type="button" disabled={!price.frame || running("frame")} onClick={() => order("frames", price.frame?.credits ?? 0)} className={`btn btn-small ${state.frame ? "btn-plain" : "btn-primary"}`}><Pencil size={16} />{state.frame ? "Draw again" : "Draw the still"}, {cost(price.frame)}</button>
            <button type="button" disabled={!price.take || !state.frame || running("take")} onClick={() => order("takes", price.take?.credits ?? 0)} className={`btn btn-small ${state.frame && !state.take ? "btn-primary" : "btn-plain"}`}><FilmIcon size={16} />{state.take ? "Film again" : "Film it"}, {cost(price.take)}</button>
            {shot.line && voice && <button type="button" disabled={!price.line || running("line")} onClick={() => order("lines", price.line?.credits ?? 0)} className="btn btn-plain btn-small"><Mic size={16} />{state.line ? "Record again" : "Record the line"}, {cost(price.line)}</button>}
          </div>
          {state.failed && <div className="mb-4"><Problem>{state.failed.error} Your credits were returned.</Problem></div>}
          <Tries view={view} onChange={onChange} />
          {state.line && <div className="mb-5"><Waveform id={state.line.id} title={shot.line} peaks={state.line.peaks} durationMs={state.line.durationMs} /></div>}
          <Fields shot={shot} onChange={onChange} />
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Choice label="Length" value={String(shot.seconds)} onChange={(n) => onChange({ seconds: n === "10" ? 10 : 5 })} options={[{ value: "5", label: "5 s" }, { value: "10", label: "10 s" }]} />
            {cast && cast.length > 0 && <Field label="Who says the line">{(ids) => <select {...ids} className="input" value={shot.speaker} onChange={(e) => onChange({ speaker: e.target.value })}><option value="">Narrator</option>{cast.filter((c) => c.voice || c.id === shot.speaker).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}</Field>}
          </div>
          <div className="mt-4"><CharacterPicker ids={shot.characterIds} max={2} onChange={(characterIds) => onChange({ characterIds })} /></div>
        </>
      ) : <p className="text-muted">This shot is not in the film. Nothing is lost.</p>}
    </section>
  );
}

/** Every try at this shot. The one in use is marked. */
function Tries({ view, onChange }: { view: ShotView; onChange: (next: Partial<Shot>) => void }) {
  const { state } = view;
  const groups = [
    { label: "Stills", key: "frame" as const, tries: state.frames, used: state.frame },
    { label: "Takes", key: "take" as const, tries: state.takes, used: state.take },
  ].filter((g) => g.tries.length > 1);
  if (groups.length === 0) return null;
  return (
    <div className="mb-5 flex flex-wrap gap-x-8 gap-y-3">
      {groups.map((g) => (
        <div key={g.key}>
          <p className="mb-1.5 text-sm font-medium">{g.label}</p>
          <ul className="flex flex-wrap gap-2">{g.tries.map((job, i) => {
            const isUsed = job.asset!.id === g.used?.id;
            return (
              <li key={job.id}><button type="button" aria-pressed={isUsed} aria-label={`Use ${g.key === "frame" ? "still" : "take"} ${g.tries.length - i}`} onClick={() => onChange({ [g.key]: job.asset!.id })} className={`block h-14 w-20 overflow-hidden rounded-lg bg-[#0b1220] ${isUsed ? "ring-3 ring-accent" : "ring-1 ring-line hover:ring-white/25"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {(job.asset!.kind === "image" || job.asset!.hasPoster) && <img src={fileUrl(job.asset!.id, 320)} alt="" className="size-full object-cover" />}
              </button></li>
            );
          })}</ul>
        </div>
      ))}
    </div>
  );
}

/** The words of a shot. Saved when you leave a box. */
function Fields({ shot, onChange }: { shot: Shot; onChange: (next: Partial<Shot>) => void }) {
  const [draft, setDraft] = useState<Record<Words, string>>({ title: shot.title, scene: shot.scene, action: shot.action, camera: shot.camera, light: shot.light, line: shot.line });
  const keep = (key: Words) => {
    const text = draft[key].trim();
    if (text.length < (SHORTEST[key] ?? 0)) return setDraft((d) => ({ ...d, [key]: shot[key] }));
    if (text !== shot[key]) onChange({ [key]: text });
  };
  const box = (key: Words, max: number) => ({ className: "input", maxLength: max, value: draft[key], onChange: (e: { target: { value: string } }) => setDraft({ ...draft, [key]: e.target.value }), onBlur: () => keep(key) });
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field label="Name">{(ids) => <input {...ids} {...box("title", 80)} />}</Field>
      <Field label="Place and time">{(ids) => <input {...ids} {...box("scene", 120)} />}</Field>
      <Field label="What we see" className="sm:col-span-2">{(ids) => <textarea {...ids} {...box("action", 1500)} rows={3} />}</Field>
      <Field label="Camera">{(ids) => <input {...ids} {...box("camera", 300)} />}</Field>
      <Field label="Light">{(ids) => <input {...ids} {...box("light", 300)} />}</Field>
      <Field label="Spoken line" className="sm:col-span-2">{(ids) => <input {...ids} {...box("line", 400)} placeholder="Nobody speaks" />}</Field>
    </div>
  );
}

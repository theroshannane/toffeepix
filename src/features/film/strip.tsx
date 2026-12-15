"use client";

import { Film, Mic, Music } from "lucide-react";
import { fileUrl, type Asset } from "@/client/api";
import { Spinner } from "@/components/ui";
import type { ShotView } from "./use-film";

interface Props { views: ShotView[]; chosen: string; onChoose: (id: string) => void; music: Asset | null }

const PX_PER_SECOND = 24;
const NARROWEST = 108;

function Cell({ view, isChosen, onChoose }: { view: ShotView; isChosen: boolean; onChoose: () => void }) {
  const { shot, number, state } = view;
  const picture = state.take ?? state.frame;
  const said = shot.line && view.voice;
  return (
    <li className={`flex shrink-0 grow flex-col gap-1.5 transition-opacity ${shot.include ? "" : "opacity-50"}`} style={{ flexBasis: Math.max(NARROWEST, state.seconds * PX_PER_SECOND) }}>
      <button type="button" onClick={onChoose} aria-pressed={isChosen} className={`relative h-[84px] overflow-hidden rounded-xl text-left transition-shadow ${isChosen ? "ring-3 ring-accent" : "ring-1 ring-line hover:ring-white/25"} ${picture ? "bg-[#0b1220]" : "bg-surface"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {picture && (picture.kind === "image" || picture.hasPoster) && <img src={fileUrl(picture.id, 320)} alt="" className="absolute inset-0 size-full object-cover" />}
        <span className={`relative flex size-full flex-col justify-between p-2 text-[12px] font-medium ${picture ? "bg-[linear-gradient(180deg,rgb(11_18_32/62%),transparent_45%,rgb(11_18_32/66%))] text-white" : "text-soft"}`}>
          <span className="flex items-center justify-between gap-1"><span className="nums font-semibold"><span className="sr-only">Shot </span>{number}</span><span className="nums">{shot.include ? `${Math.round(state.seconds * 10) / 10} s` : "Left out"}</span></span>
          <span className="flex items-center justify-between gap-1"><span className="truncate">{shot.title}</span>{state.running.length > 0 ? <Spinner label="Working" /> : state.take ? <Film size={14} className="shrink-0" aria-label="Filmed" /> : null}</span>
        </span>
      </button>
      <span className={`flex h-7 items-center gap-1.5 overflow-hidden rounded-lg px-2 text-[12px] ${!said ? "bg-raised" : state.line ? "bg-accent-wash text-accent-deep" : "border border-dashed border-field text-soft"}`}>
        {said && <><Mic size={12} className="shrink-0" aria-label={state.line ? "Recorded" : "Not recorded yet"} /><span className="truncate">{shot.line}</span></>}
      </span>
    </li>
  );
}

/** The whole film at a glance: pictures on top, words under them, music along the bottom. */
export function Strip({ views, chosen, onChoose, music }: Props) {
  const bars = music?.peaks ?? [];
  return (
    <section aria-label="Timeline" className="-mx-1 overflow-x-auto px-1 pt-1 pb-2">
      <div className="flex w-full min-w-max flex-col gap-1.5">
        <ol className="flex gap-1.5">{views.map((v) => <Cell key={v.shot.id} view={v} isChosen={v.shot.id === chosen} onChoose={() => onChoose(v.shot.id)} />)}</ol>
        <div className={`flex h-8 items-center gap-2 rounded-lg px-2.5 text-[12px] ${music ? "bg-green-wash text-green-deep" : "bg-raised text-muted"}`}>
          <Music size={13} className="shrink-0" /><span className="shrink-0">{music ? "Music" : "No music yet"}</span>
          {music && <span aria-hidden="true" className="flex h-full flex-1 items-center gap-[2px] py-1.5">{bars.map((p, i) => <span key={i} className="flex-1 rounded-full bg-green/45" style={{ height: `${Math.max(8, p * 100)}%` }} />)}</span>}
        </div>
      </div>
    </section>
  );
}

"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { fileUrl, problem, type Film } from "@/client/api";
import { Choice, Problem } from "@/components/ui";
import { Media } from "@/features/gallery/viewer";
import { SheetSkeleton } from "@/features/gallery/contact-sheet";
import { filmMusic, MAX_SHOTS, styleOf, type Shot } from "@/lib/film";
import { CallSheet } from "./call-sheet";
import { FilmSettings } from "./film-settings";
import { ShotEditor } from "./shot-editor";
import { Strip } from "./strip";
import { ColourScript } from "./style-chips";
import { shotViews, useFilm, type FilmEdit, type MakeOrder } from "./use-film";

export function FilmView({ id }: { id: string }) {
  const { query, edit, make, making } = useFilm(id);
  if (query.isError && !query.data) return <Problem onRetry={() => void query.refetch()}>{problem(query.error)}</Problem>;
  if (!query.data) return <SheetSkeleton />;
  return <Studio film={query.data} edit={edit} make={make} making={making} />;
}

interface Props { film: Film; edit: (change: FilmEdit) => void; make: (order: MakeOrder) => void; making: boolean }
type Screen = "shot" | "film";

const STAGE = { "16:9": "16 / 9", "9:16": "9 / 16", "1:1": "1 / 1" } as const;

function Studio({ film, edit, make, making }: Props) {
  const { content } = film;
  const views = shotViews(film);
  const finished = film.jobs.find((j) => j.part === "cut" && j.asset)?.asset ?? null;
  const [shotId, setShotId] = useState(content.shots[0]!.id);
  const [screen, setScreen] = useState<Screen>(finished && film.isCurrent ? "film" : "shot");
  const view = views.find((v) => v.shot.id === shotId) ?? views[0]!;
  const showsFilm = screen === "film" && finished !== null;
  const picture = showsFilm ? finished : view.state.take ?? view.state.frame;

  const setShots = (shots: Shot[]) => edit({ shots });
  const choose = (id: string) => { setShotId(id); setScreen("shot"); };
  const change = (next: Partial<Shot>) => setShots(content.shots.map((s) => (s.id === view.shot.id ? { ...s, ...next } : s)));
  const move = (by: -1 | 1) => {
    const from = content.shots.findIndex((s) => s.id === view.shot.id);
    const rest = content.shots.filter((s) => s.id !== view.shot.id);
    setShots([...rest.slice(0, from + by), view.shot, ...rest.slice(from + by)]);
  };
  const copy = () => {
    const taken = new Set(content.shots.map((s) => s.id));
    const id = Array.from({ length: MAX_SHOTS + 1 }, (_, i) => `s${i + 1}`).find((s) => !taken.has(s)) ?? `s${Date.now()}`;
    const at = content.shots.findIndex((s) => s.id === view.shot.id) + 1;
    setShots([...content.shots.slice(0, at), { ...view.shot, id, line: "", frame: null, take: null }, ...content.shots.slice(at)]);
    setShotId(id);
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="mb-2 flex items-center gap-2 text-sm text-soft"><ColourScript style={content.style} className="h-4 w-8 rounded" />{styleOf(content.style).name}</p>
          <h1 className="text-[30px] sm:text-[38px]">{film.title}</h1>
          <p className="mt-2 max-w-2xl text-muted">{content.logline}</p>
        </div>
        <a href={`/api/v1/films/${film.id}/export`} className="btn btn-plain"><Download size={18} />Download everything</a>
      </div>
      {film.sample && <p className="mb-5 rounded-2xl border border-[#fde3a7] bg-[#fffaeb] px-4 py-3 text-sm text-[#7a4a05]"><strong className="font-semibold">This is a sample plan.</strong> No AI writing model is connected yet, so the words are placeholders.</p>}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-5 max-xl:contents">
          <section aria-label="Screen" className="light-table min-w-0 rounded-[26px] p-3 sm:p-4 max-xl:order-1">
            {finished && <div className="mx-auto mb-3 max-w-[300px]"><Choice<Screen> label="Show" hideLabel value={showsFilm ? "film" : "shot"} onChange={setScreen} options={[{ value: "shot", label: `Shot ${view.number}` }, { value: "film", label: "The film" }]} /></div>}
            <div className="mx-auto grid max-h-[62dvh] place-items-center overflow-hidden rounded-2xl bg-[#0b1220]" style={{ aspectRatio: STAGE[content.aspect] }}>
              {picture ? <Media asset={picture} className="size-full object-contain" /> : <div className="px-8 text-center text-white"><p className="display nums text-5xl font-semibold text-white/30">{view.number}</p><p className="display mt-2 text-lg">{view.shot.title}</p><p className="mt-1 text-sm text-white/70">Not drawn yet</p></div>}
            </div>
            {showsFilm && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1"><p className="text-sm text-soft">{film.isCurrent ? "Your finished film" : "You have changed something since this was cut."}</p><a href={`${fileUrl(finished.id)}?download=1`} className="btn btn-primary btn-small"><Download size={17} />Download film</a></div>}
          </section>
          <div className="min-w-0 max-xl:order-2"><Strip views={views} chosen={view.shot.id} onChoose={choose} music={content.music.volume > 0 ? filmMusic(content, film.jobs) : null} /></div>
          <div className="min-w-0 max-xl:order-4"><ShotEditor key={view.shot.id} film={film} view={view} making={making} isFirst={views[0] === view} isLast={views.at(-1) === view} onChange={change} onMove={move} onCopy={copy} onMake={make} /></div>
        </div>
        <div className="flex flex-col gap-5 max-xl:contents xl:sticky xl:top-[76px]">
          <div className="min-w-0 max-xl:order-3"><CallSheet film={film} views={views} making={making} onMake={(order) => { make(order); if (order.what === "cut") setScreen("film"); }} /></div>
          <div className="min-w-0 max-xl:order-5"><FilmSettings film={film} edit={edit} /></div>
        </div>
      </div>
    </>
  );
}

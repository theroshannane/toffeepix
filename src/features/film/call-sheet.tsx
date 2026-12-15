"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Film } from "@/client/api";
import { isActive } from "@/client/hooks";
import { Problem, Spinner, Ticket } from "@/components/ui";
import { inCredits } from "@/features/gallery/frames";
import { filmMusic, type Price } from "@/lib/film";
import type { MakeOrder, ShotView } from "./use-film";

interface Props { film: Film; views: ShotView[]; making: boolean; onMake: (order: MakeOrder) => void }

interface Job { label: string; note: string; done: number; of: number; order: MakeOrder | null; verb: string; missing: boolean; working: boolean }

const add = (prices: (Price | null)[]): number => prices.reduce((sum, p) => sum + (p?.credits ?? 0), 0);
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;

/** What is done, what is left, and what each step costs. */
function plan(film: Film, views: ShotView[]): Job[] {
  const shots = views.filter((v) => v.shot.include);
  const price = (v: ShotView, part: "frame" | "take" | "line") => film.prices.shots[v.shot.id]?.[part] ?? null;
  const step = (what: "frames" | "takes" | "lines", part: "frame" | "take" | "line", list: ShotView[], all: ShotView[], label: string, note: string, verb: string): Job => {
    const prices = list.map((v) => price(v, part));
    return { label, note, of: all.length, done: all.filter((v) => (part === "frame" ? v.state.frame ?? v.state.take : v.state[part])).length, verb, working: all.some((v) => v.state.running.includes(part)), missing: prices.some((p) => p === null), order: list.length > 0 ? { what, shotIds: list.map((v) => v.shot.id), total: add(prices) } : null };
  };
  const waits = (v: ShotView, part: "frame" | "take" | "line") => v.state.running.includes(part);
  const stills = shots.filter((v) => !v.state.frame && !v.state.take && !waits(v, "frame"));
  const clips = shots.filter((v) => v.state.frame && !v.state.take && !waits(v, "take"));
  const spoken = shots.filter((v) => v.shot.line && v.voice);
  const lines = spoken.filter((v) => !v.state.line && !waits(v, "line"));
  const music = film.content.music;
  const hasMusic = music.assetId !== null || filmMusic(film.content, film.jobs) !== null;
  const makingMusic = film.jobs.some((j) => j.part === "music" && isActive(j));
  return [
    step("frames", "frame", stills, shots, "Storyboard", "One still for every shot.", `Draw ${many(stills.length, "still", "stills")}`),
    step("takes", "take", clips, shots, "Clips", "Each clip starts from its still. A shot with no clip uses the still.", `Film ${many(clips.length, "clip", "clips")}`),
    ...(spoken.length > 0 ? [step("lines", "line", lines, spoken, "Voice", "One recording for every line.", `Record ${many(lines.length, "line", "lines")}`)] : []),
    ...(music.volume > 0 ? [{ label: "Music", note: music.prompt, of: 1, done: hasMusic ? 1 : 0, verb: "Make the music", working: makingMusic, missing: film.prices.music === null, order: hasMusic || makingMusic ? null : { what: "music" as const, total: film.prices.music?.credits ?? 0 } }] : []),
  ];
}

function Row({ job, balance, making, isNext, onMake }: { job: Job; balance: number; making: boolean; isNext: boolean; onMake: Props["onMake"] }) {
  const isDone = job.done >= job.of;
  let action: ReactNode = null;
  if (job.working) action = <span className="flex items-center gap-2 text-sm text-soft"><Spinner label="Working" />Working</span>;
  else if (job.order && job.missing) action = <span className="text-[13px] text-muted">No model connected</span>;
  else if (job.order && job.order.total > balance) action = <Link href="/billing" className="text-sm font-medium text-accent-deep underline underline-offset-4">Needs {inCredits(job.order.total)}</Link>;
  else if (job.order) { const order = job.order; action = <button type="button" disabled={making} onClick={() => onMake(order)} className={`btn btn-small ${isNext ? "btn-primary" : "btn-plain"}`}>{job.verb}, {inCredits(order.total)}</button>; }
  return (
    <li className="border-t border-line py-4 first:border-0 first:pt-0">
      <div className="flex items-center gap-2.5">
        <span className={`grid size-6 shrink-0 place-items-center rounded-full ${isDone ? "bg-green text-canvas" : "border-2 border-field"}`}>{isDone && <Check size={14} strokeWidth={3} aria-label="Done" />}</span>
        <h3 className="flex-1 text-[15px]">{job.label}</h3>
        <span className="nums text-[13px] text-muted">{job.done} of {job.of}</span>
      </div>
      {!isDone && <div className="mt-1.5 flex flex-col items-start gap-2 pl-[34px]"><p className="line-clamp-2 text-[13px] text-muted">{job.note}</p>{action}</div>}
    </li>
  );
}

export function CallSheet({ film, views, making, onMake }: Props) {
  const steps = plan(film, views);
  const shots = views.filter((v) => v.shot.include);
  const left = shots.reduce((sum, v) => { const p = film.prices.shots[v.shot.id]; return sum + (v.state.frame || v.state.take ? 0 : p?.frame?.credits ?? 0) + (v.state.take ? 0 : p?.take?.credits ?? 0); }, 0) + steps.filter((s) => s.order && (s.label === "Voice" || s.label === "Music")).reduce((sum, s) => sum + s.order!.total, 0);
  const isDrawn = shots.length > 0 && shots.every((v) => v.state.frame ?? v.state.take);
  const cutting = film.jobs.some((j) => j.part === "cut" && isActive(j));
  const lastCut = film.jobs.find((j) => j.part === "cut");
  const next = steps.findIndex((s) => s.order && !s.working);
  return (
    <section aria-label="What is left to make" className="card p-5">
      {left > 0 && <div className="mb-5"><Ticket credits={left} label="To make everything" note={`You have ${film.balance}. Make it in steps.`} /></div>}
      <ol>{steps.map((s, i) => <Row key={s.label} job={s} balance={film.balance} making={making} isNext={i === next} onMake={onMake} />)}</ol>
      <div className="border-t border-line pt-4">
        {lastCut?.status === "failed" && <div className="mb-3"><Problem>{lastCut.error}</Problem></div>}
        {film.isCurrent && !cutting
          ? <p className="flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-green-wash font-medium text-green-deep"><Check size={18} strokeWidth={3} aria-hidden="true" />The film is up to date</p>
          : <button type="button" disabled={!isDrawn || cutting || making} onClick={() => onMake({ what: "cut", total: 0 })} className={`btn w-full ${next === -1 ? "btn-primary" : "btn-plain"}`}>{cutting ? <><Spinner label="Cutting" />Putting it together</> : "Put the film together, free"}</button>}
        {!isDrawn && <p className="mt-2 text-center text-[13px] text-muted">Every shot needs a still first.</p>}
      </div>
    </section>
  );
}

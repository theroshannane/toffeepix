"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Footprints, Trash2, Undo2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, problem, type WorldDetail } from "@/client/api";
import { useWorld } from "@/client/hooks";
import { Choice, Problem, Spinner, useSay } from "@/components/ui";
import { ContactSheet } from "@/features/gallery/contact-sheet";
import { framesFromJobs } from "@/features/gallery/frames";
import type { Thing } from "@/lib/world";
import { AddPanel, PlacePanel, ThingList, ThingPanel, ViewsPanel } from "./panels";
import { MakePanel } from "./make-panel";
import { useWorldEdits } from "./use-world";
import type { Mode, WorldHandle } from "./world-stage";

const WorldStage = dynamic(() => import("./world-stage").then((m) => m.WorldStage), { ssr: false, loading: () => <p className="grid size-full place-items-center"><Spinner label="Opening the world" /></p> });

type Panel = "add" | "place" | "views" | "make";

export function WorldPage({ id }: { id: string }) {
  const { data, isError, error } = useWorld(id);
  if (isError) return <Problem>{problem(error)}</Problem>;
  if (!data) return <div className="developing h-[70dvh] rounded-[26px]" aria-busy="true" aria-label="Loading" />;
  return <Editor key={data.id} detail={data} />;
}

function Title({ detail }: { detail: WorldDetail }) {
  const client = useQueryClient();
  const say = useSay();
  const save = useMutation({ mutationFn: (title: string) => api(`/worlds/${detail.id}`, { method: "PUT", json: { title } }), onSuccess: () => { for (const key of ["worlds", "world"]) void client.invalidateQueries({ queryKey: [key] }); }, onError: (e) => say(problem(e), "bad") });
  return <h1 className="min-w-0 flex-1 text-[26px] sm:text-[32px]"><input aria-label="Name of this world" defaultValue={detail.title} maxLength={80} onBlur={(e) => { const t = e.target.value.trim(); if (t && t !== detail.title) save.mutate(t); }} className="-mx-2 w-full rounded-xl bg-transparent px-2 py-1 hover:bg-paper focus:bg-surface" /></h1>;
}

function Editor({ detail }: { detail: WorldDetail }) {
  const client = useQueryClient();
  const router = useRouter();
  const say = useSay();
  const edits = useWorldEdits(detail.id, detail.content);
  const { world, changeThing, undo } = edits;
  const [picked, setPicked] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("translate");
  const [panel, setPanel] = useState<Panel>("add");
  const [walking, setWalking] = useState(false);
  const [asking, setAsking] = useState(false);
  const stage = useRef<WorldHandle>(null);
  const getStage = useCallback(() => stage.current, []);
  const move = useCallback((id: string, change: Pick<Thing, "at" | "turn" | "size">) => changeThing(id, change), [changeThing]);
  const pick = useCallback((id: string | null) => { setPicked(id); if (id) { setPanel("add"); setWalking(false); } }, []);
  const remove = useMutation({ mutationFn: () => api(`/worlds/${detail.id}`, { method: "DELETE" }), onSuccess: () => { void client.invalidateQueries({ queryKey: ["worlds"] }); router.push("/worlds"); }, onError: (e) => say(problem(e), "bad") });
  const thing = world.things.find((t) => t.id === picked) ?? null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      if (e.key === "Escape") { setPicked(null); setWalking(false); }
      if ((e.key === "Delete" || e.key === "Backspace") && picked) { edits.change((w) => ({ ...w, things: w.things.filter((t) => t.id !== picked) })); setPicked(null); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, picked, edits]);

  return (
    <>
      <div className="mb-4 flex items-center gap-2">
        <Title detail={detail} />
        <span className="hidden text-[13px] text-muted sm:inline" aria-live="polite">{edits.isSaved ? "Saved" : "Saving"}</span>
        <button type="button" onClick={undo} disabled={!edits.canUndo} aria-label="Undo" className="btn btn-quiet btn-icon"><Undo2 size={19} /></button>
        {asking ? <span className="flex items-center gap-1 text-sm">Delete?<button type="button" onClick={() => remove.mutate()} disabled={remove.isPending} className="btn btn-danger btn-small">Delete</button><button type="button" onClick={() => setAsking(false)} className="btn btn-quiet btn-small">Keep</button></span> : <button type="button" onClick={() => setAsking(true)} aria-label="Delete this world" className="btn btn-danger btn-icon"><Trash2 size={18} /></button>}
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
        <div className="relative h-[58dvh] min-h-[340px] overflow-hidden rounded-[26px] bg-raised shadow-rest lg:sticky lg:top-[76px] lg:h-[calc(100dvh-180px)]">
          <WorldStage ref={stage} world={world} picked={picked} mode={mode} walking={walking} onPick={pick} onMove={move} />
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3"><button type="button" onClick={() => { setWalking((w) => !w); setPicked(null); }} aria-pressed={walking} className="glass pointer-events-auto flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium aria-pressed:bg-ink aria-pressed:text-canvas"><Footprints size={17} />{walking ? "Arrow keys to walk, drag to look" : "Walk around"}</button></div>
        </div>
        <aside className="card flex flex-col gap-5 p-5" aria-label="Tools">
          {thing ? (
            <><div className="flex items-baseline justify-between gap-3"><h2 className="truncate text-lg">{thing.name}</h2><button type="button" onClick={() => setPicked(null)} className="text-sm font-medium text-accent-deep underline-offset-4 hover:underline">Done</button></div><ThingPanel edits={edits} thing={thing} mode={mode} onMode={setMode} onPick={setPicked} /></>
          ) : (
            <><Choice<Panel> label="Tools" hideLabel value={panel} onChange={setPanel} options={[{ value: "add", label: "Add" }, { value: "place", label: "Place" }, { value: "views", label: "Views" }, { value: "make", label: "Make" }]} />
              {panel === "add" && <AddPanel edits={edits} stage={getStage} onPick={setPicked} />}
              {panel === "place" && <PlacePanel key={world.about} edits={edits} />}
              {panel === "views" && <ViewsPanel edits={edits} stage={getStage} />}
              {panel === "make" && <MakePanel id={detail.id} title={detail.title} edits={edits} versions={detail.versions} stage={getStage} onDone={() => void client.invalidateQueries({ queryKey: ["world", detail.id] })} />}</>
          )}
          <ThingList edits={edits} picked={picked} onPick={pick} />
        </aside>
      </div>
      {detail.jobs.length > 0 && <section aria-labelledby="taken" className="mt-14"><h2 id="taken" className="mb-4 text-2xl">Taken here</h2><ContactSheet frames={framesFromJobs(detail.jobs)} /></section>}
    </>
  );
}

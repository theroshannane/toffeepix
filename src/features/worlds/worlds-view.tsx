"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { api, problem } from "@/client/api";
import { useWorlds } from "@/client/hooks";
import { Field, Problem, Spinner } from "@/components/ui";
import { ReferencePicker } from "@/features/create/reference-picker";
import { hourName } from "@/lib/world";
import { PlanDrawing } from "./plan-drawing";

const IDEAS = ["A quiet stone courtyard with one old tree at sunset", "A small modern living room with a big window", "A city corner at night with street lamps and parked cars", "A snowy clearing in a pine forest"];

export function WorldsView({ objectId }: { objectId: string | null }) {
  const router = useRouter();
  const client = useQueryClient();
  const { data, isPending, isError, error, refetch } = useWorlds();
  const [words, setWords] = useState("");
  const [picture, setPicture] = useState<string[]>([]);
  const make = useMutation({
    mutationFn: (json: Record<string, unknown>) => api<{ id: string }>("/worlds", { json }),
    onSuccess: ({ id }) => { void client.invalidateQueries({ queryKey: ["worlds"] }); router.push(`/worlds/${id}`); },
  });
  const ready = words.trim().length >= 3 || picture.length > 0;
  return (
    <>
      <div className="mb-14 grid items-center gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div><h1 className="caps text-[34px] sm:text-[46px]">Build a place.<br />Then film it.</h1><p className="mt-3 max-w-md text-muted">Describe somewhere, or show a photo or floor plan. Walk around it, move things, change the hour. Every picture and film you take of it matches.</p></div>
        <form className="card flex flex-col gap-4 p-5" onSubmit={(e) => { e.preventDefault(); if (ready) make.mutate({ words, ...(picture[0] ? { pictureId: picture[0] } : {}), ...(objectId ? { objectId } : {}) }); }}>
          <Field label="What is this place?">{(ids) => <textarea {...ids} className="input" rows={3} maxLength={1500} value={words} onChange={(e) => setWords(e.target.value)} placeholder={IDEAS[0]} />}</Field>
          <div className="flex flex-wrap gap-1.5">{IDEAS.slice(1).map((idea) => <button key={idea} type="button" onClick={() => setWords(idea)} className="rounded-full border border-line px-3 py-1.5 text-left text-[13px] hover:border-field hover:bg-paper">{idea}</button>)}</div>
          <ReferencePicker ids={picture} max={1} onChange={setPicture} hint="A photo of a place, or a floor plan. Rooms and walls are rebuilt from it as simple shapes." />
          {make.isError && <Problem>{problem(make.error)}</Problem>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={!ready || make.isPending} className="btn btn-primary">{make.isPending && <Spinner label="Building" />}{make.isPending ? "Laying it out" : "Build it"}</button>
            <button type="button" disabled={make.isPending} onClick={() => make.mutate(objectId ? { objectId } : {})} className="btn btn-quiet">{objectId ? "Start with just the object" : "Start empty"}</button>
            <span className="ml-auto text-[13px] text-muted">Free</span>
          </div>
        </form>
      </div>
      {isError ? <Problem onRetry={() => void refetch()}>{problem(error)}</Problem>
        : isPending ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">{[0, 1, 2].map((i) => <div key={i} className="developing aspect-[3/2] rounded-[22px]" />)}</div>
        : data.length > 0 && (
          <section aria-labelledby="worlds"><h2 id="worlds" className="mb-4 text-2xl">Your worlds</h2>
            <ul className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">{data.map((w) => (
              <li key={w.id}><Link href={`/worlds/${w.id}`} className="group block">
                <span className="block aspect-[3/2] overflow-hidden rounded-[22px] border border-line transition-shadow duration-300 group-hover:shadow-lift"><PlanDrawing world={w} /></span>
                <span className="display mt-3 block truncate text-lg font-medium">{w.title}</span><span className="block text-sm text-muted">{w.things.length} {w.things.length === 1 ? "thing" : "things"}, {hourName(w.hour)}</span>
              </Link></li>
            ))}</ul>
          </section>
        )}
    </>
  );
}

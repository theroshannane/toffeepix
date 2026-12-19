"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api, problem, type Estimate, type Job } from "@/client/api";
import { refreshWork, useJobs, useMe } from "@/client/hooks";
import { Choice, Empty, Field, Problem, Spinner, Ticket, useSay } from "@/components/ui";
import { QUALITY_LABEL } from "@/features/create/labels";
import { ReferencePicker } from "@/features/create/reference-picker";
import { ContactSheet, SheetSkeleton } from "@/features/gallery/contact-sheet";
import { framesFromJobs } from "@/features/gallery/frames";
import { QUALITIES, objectViews, type Quality } from "@/lib/models";
import { NotEnoughCredits } from "@/features/account/not-enough-credits";

const viewsFor = objectViews;
const MOST_VIEWS = Math.max(...QUALITIES.map(viewsFor));
const MANY_VIEWS: Quality = QUALITIES.find((q) => viewsFor(q) === MOST_VIEWS) ?? "economy";

/** Makes a 3D object from words or up to a few pictures. */
export function ObjectsView({ start }: { start: { prompt: string; ref: string | null } }) {
  const client = useQueryClient();
  const say = useSay();
  const { data: me } = useMe();
  const jobs = useJobs("&kind=model");
  const [prompt, setPrompt] = useState(start.prompt);
  const [pictures, setPictures] = useState<string[]>(start.ref ? [start.ref] : []);
  const [quality, setQuality] = useState<Quality>("standard");
  const attempt = useRef<string | null>(null);
  const reset = () => { attempt.current = null; };

  const shape = { kind: "model", quality, aspect: "1:1", durationSec: 0, count: 1 };
  const estimate = useQuery({ queryKey: ["estimate", shape, pictures.length, me?.balance], queryFn: () => api<Estimate>("/estimate", { json: { ...shape, references: pictures.length } }), placeholderData: keepPreviousData });
  const price = estimate.data;
  const make = useMutation({ mutationFn: () => { attempt.current ??= crypto.randomUUID(); return api<Job[]>("/jobs", { json: { ...shape, prompt, references: pictures, idempotencyKey: attempt.current } }); }, onSuccess: () => { reset(); say("Making your 3D object"); refreshWork(client); } });
  // A new object has no picture of itself until someone's browser draws it.
  const bare = jobs.data?.find((j) => j.asset?.kind === "model" && !j.asset.hasPoster)?.asset;
  const drawn = useRef(new Set<string>());
  useEffect(() => {
    if (!bare || drawn.current.has(bare.id)) return;
    drawn.current.add(bare.id);
    void import("@/features/three/cover").then((m) => m.makeCover(bare)).then(() => refreshWork(client)).catch(() => undefined);
  }, [bare, client]);

  // More views than a quality takes moves to the quality that reads them; a quality that takes fewer keeps the first ones and says so.
  const pickPictures = (ids: string[]) => { reset(); setPictures(ids); if (ids.length > viewsFor(quality)) setQuality(MANY_VIEWS); };
  const pickQuality = (q: Quality) => {
    reset();
    setQuality(q);
    const room = viewsFor(q);
    if (pictures.length <= room) return;
    setPictures(pictures.slice(0, room));
    say(`${QUALITY_LABEL[q]} takes ${room === 1 ? "one picture, so only the first one is kept" : `up to ${room} pictures, so the first ${room} are kept`}`);
  };

  const ready = pictures.length > 0 || prompt.trim().length >= 3;
  const frames = framesFromJobs(jobs.data ?? []);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
      <form className="card flex flex-col gap-5 p-5 lg:sticky lg:top-[76px]" onSubmit={(e) => { e.preventDefault(); if (ready && price?.enough) make.mutate(); }}>
        <div><h1 className="caps text-2xl">3D object</h1><p className="mt-1 text-sm text-muted">From pictures or a few words. Turn it, download it, or stand it in a world.</p></div>
        <ReferencePicker ids={pictures} max={MOST_VIEWS} onChange={pickPictures} hint={pictures.length > 1 ? `${pictures.length} views of the same thing. Only ${QUALITY_LABEL[MANY_VIEWS]} takes more than one picture.` : `One thing on a plain background works best. On ${QUALITY_LABEL[MANY_VIEWS]} you can add up to ${MOST_VIEWS} views of it, from different sides.`} />
        <Field label={pictures.length > 0 ? "Anything to add? (optional)" : "What is it?"}>{(ids) => <textarea {...ids} className="input" rows={3} maxLength={1000} value={prompt} onChange={(e) => { reset(); setPrompt(e.target.value); }} placeholder="A carved wooden chair with a woven seat" />}</Field>
        <Choice<Quality> label="Quality" value={quality} onChange={pickQuality} options={QUALITIES.map((q) => ({ value: q, label: QUALITY_LABEL[q] }))} />
        <Ticket credits={price?.model ? price.total : null} label={price?.model ?? (price ? price.reason : "Working out the price")} note={!price ? "One moment" : price.enough ? `Leaves you ${price.balance - price.total} of ${price.balance}` : `You have ${price.balance}`} />
        {make.isError && <Problem>{problem(make.error)}</Problem>}
        {price?.model && !price.enough ? <NotEnoughCredits need={price.total} have={price.balance} /> : <button type="submit" disabled={!ready || !price?.enough || make.isPending} className="btn btn-primary min-h-[50px] text-base">{make.isPending && <Spinner label="Starting" />}Make it</button>}
        <p className="text-center text-[13px] text-muted">Saved as a GLB file. Takes a minute or two.</p>
      </form>
      <section aria-label="Your 3D objects">{jobs.isError ? <Problem onRetry={() => void jobs.refetch()}>{problem(jobs.error)}</Problem> : jobs.isPending ? <SheetSkeleton /> : frames.length === 0 ? <Empty title="Nothing to turn around yet">Make a chair, a shoe, a creature.</Empty> : <ContactSheet frames={frames} bare={false} />}</section>
    </div>
  );
}

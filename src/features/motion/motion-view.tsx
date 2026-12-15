"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Film } from "lucide-react";
import { useRef, useState } from "react";
import { api, fileUrl, problem, type Asset, type EditPrice, type Job } from "@/client/api";
import { refreshWork, useJobs, useMe } from "@/client/hooks";
import { Choice, Empty, Field, Problem, Spinner, Ticket, useSay } from "@/components/ui";
import { ReferencePicker } from "@/features/create/reference-picker";
import { ClipPicker } from "@/features/gallery/clip-picker";
import { ContactSheet, SheetSkeleton } from "@/features/gallery/contact-sheet";
import { framesFromJobs } from "@/features/gallery/frames";
import { findTool } from "@/lib/tools";
import { NotEnoughCredits } from "@/features/account/not-enough-credits";

const TOOL = findTool("motion")!;

/** The person in a picture moves like the person in a video. */
export function MotionView({ start }: { start: string | null }) {
  const client = useQueryClient();
  const say = useSay();
  const { data: me } = useMe();
  const jobs = useJobs("&kind=visual");
  const [picture, setPicture] = useState<string[]>(start ? [start] : []);
  const [move, setMove] = useState<Asset | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [quality, setQuality] = useState<"economy" | "standard">("economy");
  const [words, setWords] = useState("");
  const [agreed, setAgreed] = useState(false);
  const attempt = useRef<string | null>(null);
  const reset = () => { attempt.current = null; };

  const shape = { tool: TOOL.id, assetId: picture[0] ?? "", otherId: move?.id ?? "", quality };
  const price = useQuery({ queryKey: ["edit-price", shape, me?.balance], queryFn: () => api<EditPrice>("/edits/price", { json: shape }), enabled: picture.length > 0 && move !== null, placeholderData: keepPreviousData, retry: false });
  const make = useMutation({ mutationFn: () => { attempt.current ??= crypto.randomUUID(); return api<Job>("/edits", { json: { ...shape, words, agreed, idempotencyKey: attempt.current } }); }, onSuccess: () => { reset(); say("Copying the movement"); refreshWork(client); } });
  const cost = picture.length > 0 && move ? price.data : undefined;
  const frames = framesFromJobs((jobs.data ?? []).filter((j) => j.tool === TOOL.id));

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
      <form className="card flex flex-col gap-5 p-5 lg:sticky lg:top-[76px]" onSubmit={(e) => { e.preventDefault(); if (cost?.enough && agreed) make.mutate(); }}>
        <div><h1 className="caps text-2xl">Copy a movement</h1><p className="mt-1 text-sm text-muted">{TOOL.about}</p></div>
        <div><p className="mb-1.5 text-sm font-medium">Who moves</p><ReferencePicker ids={picture} max={1} onChange={(ids) => { reset(); setPicture(ids); }} hint="One person, whole body in view." /></div>
        <div>
          <p className="mb-1.5 text-sm font-medium">The movement</p>
          {move && <div className="mb-2 flex items-center gap-3"><span className="aspect-video w-28 shrink-0 overflow-hidden rounded-xl bg-paper">{/* eslint-disable-next-line @next/next/no-img-element */}{move.hasPoster && <img src={fileUrl(move.id, 320)} alt="" className="size-full object-cover" />}</span><span className="min-w-0 text-sm"><span className="block truncate font-medium">{move.title}</span><span className="nums text-muted">{Math.round((move.durationMs ?? 0) / 1000)} seconds</span></span></div>}
          <button type="button" onClick={() => setChoosing(true)} className="btn btn-plain btn-small"><Film size={17} />{move ? "Choose another" : "Choose a video"}</button>
        </div>
        <Choice label="Quality" value={quality} onChange={(q) => { reset(); setQuality(q); }} options={[{ value: "economy", label: "Quick" }, { value: "standard", label: "Closer match" }]} />
        <Field label={TOOL.words!.label}>{(ids) => <input {...ids} className="input" maxLength={500} value={words} onChange={(e) => { reset(); setWords(e.target.value); }} placeholder={TOOL.words!.placeholder} />}</Field>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-paper px-4 py-3 text-sm"><input type="checkbox" className="mt-0.5 size-[18px] shrink-0 accent-accent" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /><span>I have the right to use both the person in the picture and the video.</span></label>
        {price.isError && cost === undefined && <Problem>{problem(price.error)}</Problem>}
        {cost && <Ticket credits={cost.credits} label={`${cost.durationSec} seconds, ${cost.model}`} note={cost.enough ? `Leaves you ${cost.balance - cost.credits} of ${cost.balance}` : `You have ${cost.balance}`} />}
        {make.isError && <Problem>{problem(make.error)}</Problem>}
        {cost && !cost.enough ? <NotEnoughCredits need={cost.credits} have={cost.balance} /> : <button type="submit" disabled={!cost || !agreed || make.isPending} className="btn btn-primary min-h-[50px] text-base">{make.isPending && <Spinner label="Starting" />}Make the video</button>}
        <p className="text-center text-[13px] text-muted">{TOOL.limit}</p>
      </form>
      <section aria-label="Movements you have copied">{jobs.isPending ? <SheetSkeleton /> : frames.length === 0 ? <Empty title="Nothing moving yet">Film yourself walking, waving or dancing. Then give that movement to anyone you have drawn.</Empty> : <ContactSheet frames={frames} />}</section>
      {choosing && <ClipPicker title="The movement" note="One person, whole body in view, up to 30 seconds. It stays in your library to use again." onPick={(a) => { reset(); setMove(a); setChoosing(false); }} onClose={() => setChoosing(false)} />}
    </div>
  );
}

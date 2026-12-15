"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AudioLines, Box, Check, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fileUrl, problem, type Job } from "@/client/api";
import { isActive, refreshWork } from "@/client/hooks";
import { Spinner, useSay } from "@/components/ui";
import { createLink, type Frame } from "./frames";

function useSeconds(since: string): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  return Math.max(0, Math.round((now - new Date(since).getTime()) / 1000));
}

export function Developing({ job }: { job: Job }) {
  const client = useQueryClient();
  const say = useSay();
  const seconds = useSeconds(job.createdAt);
  const cancel = useMutation({ mutationFn: () => api(`/jobs/${job.id}/cancel`, { method: "POST" }), onSuccess: () => { say("Cancelled. Credits returned."); refreshWork(client); void client.invalidateQueries({ queryKey: ["plan"] }); }, onError: (e) => say(problem(e), "bad") });
  return (
    <div className="developing flex size-full flex-col justify-between rounded-2xl p-3.5">
      <p className="flex items-center gap-2 text-sm font-medium"><Spinner label="Working" />{job.status === "queued" ? "Waiting" : "Making it"}<span className="nums font-normal text-muted">{seconds} s</span></p>
      <button type="button" onClick={() => cancel.mutate()} disabled={cancel.isPending} className="w-fit rounded-full bg-surface/80 px-3 py-1.5 text-[13px] font-medium hover:bg-surface">Cancel</button>
    </div>
  );
}

export function Failed({ job }: { job: Job }) {
  return (
    <div className="flex size-full flex-col justify-between overflow-auto rounded-2xl border border-red-deep/30 bg-red-wash p-3.5 text-sm">
      <div><p className="font-semibold text-red-deep">Did not work</p><p className="mt-1 text-[13px] leading-snug text-red-deep">{job.error} Your credits were returned.</p></div>
      <Link href={createLink(job)} className="mt-2 w-fit font-semibold text-red-deep underline underline-offset-4">Try again</Link>
    </div>
  );
}

function SoundBars({ peaks }: { peaks: number[] | null }) {
  const bars = (peaks ?? []).filter((_, i) => i % 2 === 0);
  return <span aria-hidden="true" className="flex size-full items-center gap-[3px] bg-[linear-gradient(160deg,rgb(255_178_31/8%),rgb(169_139_255/10%))] px-4">{bars.map((p, i) => <span key={i} className="min-w-0 flex-1 rounded-full bg-white/35" style={{ height: `${Math.max(6, p * 70)}%` }} />)}</span>;
}

interface TileProps { frame: Frame; number: string; picked: boolean; onOpen: () => void; onPick?: () => void }

export function FrameTile({ frame, number, picked, onOpen, onPick }: TileProps) {
  const { asset, job } = frame;
  const still = asset && (asset.kind === "image" || asset.hasPoster);
  const length = asset?.kind === "model" ? "3D object" : asset?.durationMs ? `${Math.round(asset.durationMs / 1000)} s` : asset?.kind === "audio" ? "Sound" : "Video";
  return (
    <figure className="frame" style={{ ["--ratio" as string]: Math.min(2, Math.max(0.5, frame.ratio)) }}>
      <div className="relative overflow-hidden rounded-2xl" style={{ aspectRatio: frame.ratio }}>
        {asset ? (
          <button type="button" onClick={onOpen} aria-label={`Open ${number}${asset.kind === "image" ? "" : `, ${length}`}: ${asset.title}`} className={`group block size-full overflow-hidden rounded-2xl bg-raised transition-shadow hover:shadow-lift ${picked ? "ring-3 ring-accent ring-inset" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {still && <img src={fileUrl(asset.id, 640)} alt={asset.title} loading="lazy" className={`size-full object-cover transition-transform duration-500 ease-settle group-hover:scale-[1.02] ${picked ? "scale-95 rounded-xl" : ""}`} />}
            {asset.kind === "audio" && <SoundBars peaks={asset.peaks} />}
            {asset.kind === "model" && !still && <span className="grid size-full place-items-center text-muted"><Box size={48} strokeWidth={1.2} /></span>}
            {asset.kind !== "image" && <span className="glass nums absolute right-2.5 bottom-2.5 flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium">{asset.kind === "audio" ? <AudioLines size={13} /> : asset.kind === "model" ? <Box size={13} /> : <Play size={12} fill="currentColor" />}{length}</span>}
          </button>
        ) : job && isActive(job) ? <Developing job={job} /> : job ? <Failed job={job} /> : null}
      </div>
      <figcaption className="mt-1.5 flex min-h-7 items-center gap-2 text-[13px] text-soft">
        <span className="nums font-semibold text-ink">{number}</span>
        {asset?.approved && <Check size={15} strokeWidth={3} className="shrink-0 text-green" aria-label="Approved" />}
        <span className="min-w-0 flex-1 truncate">{job?.model ?? (asset?.madeBy ?? (asset?.source === "upload" ? "Uploaded" : asset?.title))}</span>
        {asset && onPick && (
          <label className="flex cursor-pointer items-center gap-1.5 py-1 text-[12px]">
            <input type="checkbox" checked={picked} onChange={onPick} className="size-4 accent-accent" /><span>Compare<span className="sr-only"> {number}</span></span>
          </label>
        )}
      </figcaption>
    </figure>
  );
}

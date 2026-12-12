"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { problem, type Job } from "@/client/api";
import { isActive, useAssets, useJobs } from "@/client/hooks";
import { Empty, Problem } from "@/components/ui";
import { frameNumber, framesFromAssets, framesFromJobs, type Frame } from "@/features/gallery/frames";
import { Developing, Failed } from "@/features/gallery/frame-tile";
import { Viewer } from "@/features/gallery/viewer";
import { SOUND_LABEL } from "./settings";
import { SoundComposer } from "./sound-composer";
import { Waveform } from "./waveform";

function Track({ frame, number, onOpen }: { frame: Frame; number: string; onOpen: () => void }) {
  const { asset, job } = frame;
  if (!asset) return <li className="h-[124px]">{job && (isActive(job) ? <Developing job={job} /> : <Failed job={job} />)}</li>;
  return (
    <li className="card px-4 py-4 sm:px-5">
      <div className="mb-3 flex items-center gap-3">
        <span className="nums text-[13px] font-semibold">{number}</span>
        <h3 className="min-w-0 flex-1 truncate text-[15px]">{asset.title}</h3>
        {asset.approved && <Check size={16} strokeWidth={3} className="shrink-0 text-green" aria-label="Approved" />}
        <span className="shrink-0 rounded-full bg-[#f1f4f8] px-2.5 py-0.5 text-[12px] font-medium text-soft">{asset.use ? SOUND_LABEL[asset.use] : "Uploaded"}</span>
        <button type="button" onClick={onOpen} className="btn btn-quiet btn-small -mr-2">Open<span className="sr-only"> {number}</span></button>
      </div>
      <Waveform id={asset.id} title={asset.title} peaks={asset.peaks} durationMs={asset.durationMs} />
    </li>
  );
}

const isWaiting = (job: Job) => isActive(job) || job.status === "failed";

export function SoundWorkspace({ start }: { start: string }) {
  const jobs = useJobs("&kind=audio");
  const assets = useAssets("&kind=audio");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const frames = [...framesFromJobs((jobs.data ?? []).filter(isWaiting)), ...framesFromAssets(assets.data ?? [])];
  const opened = frames.find((f) => f.key === openKey)?.asset;
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
      <h1 className="sr-only">Sound</h1>
      <SoundComposer key={start} start={start} />
      <section aria-label="Your sounds">
        {assets.isError ? <Problem onRetry={() => void assets.refetch()}>{problem(assets.error)}</Problem>
          : assets.isPending ? <div className="developing h-[124px] rounded-[22px]" aria-busy="true" aria-label="Loading" />
          : frames.length === 0 ? <Empty title="Nothing to hear yet">Write a line and pick a voice. Or describe some music.</Empty>
          : <ul className="flex flex-col gap-3">{frames.map((f, i) => <Track key={f.key} frame={f} number={frameNumber(i)} onOpen={() => setOpenKey(f.key)} />)}</ul>}
      </section>
      {opened && <Viewer key={opened.id} asset={opened} onClose={() => setOpenKey(null)} />}
    </div>
  );
}

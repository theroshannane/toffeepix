"use client";

import { Columns2 } from "lucide-react";
import { useState } from "react";
import { Dialog } from "@/components/ui";
import { FrameTile } from "./frame-tile";
import { frameNumber, inCredits, type Frame } from "./frames";
import { Media, Viewer } from "./viewer";

const MAX_COMPARE = 4;

/** Pictures laid out like a photographer's contact sheet: numbered, true to shape, ready to compare. */
export function ContactSheet({ frames, bare }: { frames: Frame[]; bare?: boolean }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const opened = frames.find((f) => f.key === openKey);
  const chosen = picked.map((key) => frames.findIndex((f) => f.key === key)).filter((i) => i >= 0 && frames[i]!.asset);
  const pick = (key: string) => setPicked((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list.slice(-(MAX_COMPARE - 1)), key]));
  const canCompare = !bare && frames.filter((f) => f.asset).length > 1;

  return (
    <div className={bare ? "" : "light-table rounded-[26px] p-3.5 sm:p-5"}>
      <div className="sheet">
        {frames.map((frame, i) => <FrameTile key={frame.key} frame={frame} number={frameNumber(i)} picked={picked.includes(frame.key)} onOpen={() => setOpenKey(frame.key)} onPick={canCompare ? () => pick(frame.key) : undefined} />)}
      </div>
      {chosen.length > 1 && (
        <div className="sticky bottom-24 z-20 mt-4 flex justify-center md:bottom-6">
          <div className="glass flex items-center gap-1 rounded-full border p-1.5 shadow-lift">
            <button type="button" onClick={() => setComparing(true)} className="btn btn-primary btn-small"><Columns2 size={17} />Compare {chosen.map(frameNumber).join(" and ")}</button>
            <button type="button" onClick={() => setPicked([])} className="btn btn-quiet btn-small">Clear</button>
          </div>
        </div>
      )}
      {opened?.asset && <Viewer key={opened.key} asset={opened.asset} onClose={() => setOpenKey(null)} />}
      {comparing && chosen.length > 1 && (
        <Dialog open onClose={() => setComparing(false)} title="Compare" wide>
          <div className="grid gap-4 sm:grid-cols-2">
            {chosen.map((i) => <figure key={frames[i]!.key}><Media asset={frames[i]!.asset!} className="max-h-[60dvh] w-full rounded-2xl bg-paper object-contain" /><figcaption className="mt-2 text-sm"><span className="nums font-semibold">{frameNumber(i)}</span> <span className="text-muted">{frames[i]!.job ? `${frames[i]!.job!.model}, ${inCredits(frames[i]!.job!.creditsCharged)}` : frames[i]!.asset!.title}</span></figcaption></figure>)}
          </div>
        </Dialog>
      )}
    </div>
  );
}

export function SheetSkeleton() {
  return <div className="light-table rounded-[26px] p-5" aria-busy="true" aria-label="Loading"><div className="sheet">{[1, 1.5, 0.75, 1.78, 1].map((ratio, i) => <div key={i} className="frame" style={{ ["--ratio" as string]: ratio }}><div className="developing rounded-2xl" style={{ aspectRatio: ratio }} /></div>)}</div></div>;
}

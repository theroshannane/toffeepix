"use client";

import { CircleHelp, FolderOpen } from "lucide-react";
import Link from "next/link";
import { problem } from "@/client/api";
import { useJobs } from "@/client/hooks";
import { Problem } from "@/components/ui";
import { ContactSheet, SheetSkeleton } from "@/features/gallery/contact-sheet";
import { framesFromJobs } from "@/features/gallery/frames";
import { Composer } from "./composer";

/** Four example frames tipped like prints on a table, above the first words of an empty studio. */
const PRINTS = [
  { src: "/frames/04.webp", at: "-rotate-[8deg] translate-y-3" },
  { src: "/frames/01.webp", at: "-rotate-[2deg] -ml-6" },
  { src: "/frames/03.webp", at: "z-10 -ml-6 rounded-full" },
  { src: "/frames/06.webp", at: "rotate-[7deg] -ml-6 translate-y-2" },
];

function FirstFrame() {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center px-6 py-16 text-center">
      <div aria-hidden="true" className="mb-8 flex items-center">
        {PRINTS.map((p) => <img key={p.src} src={p.src} alt="" className={`size-[104px] object-cover shadow-lift ring-[3px] ring-white/15 sm:size-[124px] ${p.at.includes("rounded-full") ? "" : "rounded-2xl"} ${p.at}`} />)}
      </div>
      <h2 className="caps text-[30px] sm:text-[44px]">Start creating with<br /><span className="text-accent">ToffeePix</span></h2>
      <p className="mt-3 max-w-md text-[15px] text-soft">Describe a scene, a product or a mood on the left. The price shows on the button before you press it.</p>
    </div>
  );
}

export function CreateWorkspace({ start }: { start: string }) {
  const jobs = useJobs("&kind=visual");
  const frames = framesFromJobs(jobs.data ?? []);
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[372px_minmax(0,1fr)]">
      <h1 className="sr-only">Create</h1>
      <Composer key={start} start={start} />
      <section aria-label="What you have made" className="min-h-[70dvh] rounded-2xl border border-line bg-[#0d0d10] p-3 lg:min-h-[calc(100dvh-80px)]">
        <div className="mb-3 flex items-center gap-2">
          <Link href="/library" className="chip"><FolderOpen size={16} className="text-muted" aria-hidden="true" />My generations</Link>
          <a href="#how" className="chip max-sm:hidden"><CircleHelp size={16} className="text-muted" aria-hidden="true" />How it works</a>
        </div>
        {jobs.isError ? <Problem onRetry={() => void jobs.refetch()}>{problem(jobs.error)}</Problem>
          : jobs.isPending ? <SheetSkeleton />
          : frames.length === 0 ? <FirstFrame />
          : <ContactSheet frames={frames} bare />}
        <p id="how" className="mt-6 border-t border-line pt-3 text-[13px] text-muted">How it works: write what you want, pick a shape and quality, and press Make. You pay the credits on the button, and get every one back if the model fails.</p>
      </section>
    </div>
  );
}

"use client";

import { AudioLines, Blocks, Clapperboard, Film, Image as ImageIcon, LayoutTemplate, Megaphone } from "lucide-react";
import Link from "next/link";
import { useJobs, useMe, useProjects } from "@/client/hooks";
import { Empty } from "@/components/ui";
import { CopilotForm } from "@/features/plans/copilot-form";
import { ContactSheet, SheetSkeleton } from "@/features/gallery/contact-sheet";
import { framesFromJobs } from "@/features/gallery/frames";
import { ProjectGrid } from "@/features/account/project-grid";
import { FeatureCards, Spotlight } from "./highlights";

const QUICK = [
  { href: "/create?kind=image", label: "Image", icon: ImageIcon },
  { href: "/create?kind=video", label: "Video", icon: Clapperboard },
  { href: "/film", label: "Film", icon: Film },
  { href: "/sound", label: "Voice or music", icon: AudioLines },
  { href: "/marketing", label: "Campaign", icon: Megaphone },
  { href: "/designs", label: "Posts", icon: LayoutTemplate },
  { href: "/workflows", label: "Workflow", icon: Blocks },
];
const RECENT = 12;
const FEW_CREDITS = 10;

export function HomeView({ firstName }: { firstName: string }) {
  const { data: me } = useMe();
  const jobs = useJobs();
  const { data: projects } = useProjects();
  const frames = framesFromJobs(jobs.data ?? []).slice(0, RECENT);
  return (
    <>
      <div className="mx-auto max-w-3xl pt-2 pb-14 sm:pt-8">
        <h1 className="rise mb-6 text-center text-[34px] sm:text-[46px]">What are we making, {firstName}?</h1>
        <div className="rise" style={{ animationDelay: "60ms" }}><CopilotForm compact /></div>
        <div className="rise mt-5 flex flex-wrap items-center justify-center gap-2" style={{ animationDelay: "120ms" }}>
          <span className="mr-1 text-sm text-muted">Or start with</span>
          {QUICK.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className="btn btn-plain btn-small"><Icon size={17} />{label}</Link>)}
        </div>
        {me && !me.connected.images && <p className="mx-auto mt-6 max-w-xl rounded-2xl border border-[#fde3a7] bg-[#fffaeb] px-4 py-3 text-center text-sm text-[#7a4a05]"><strong className="font-semibold">Sample mode.</strong> No AI model is connected, so pictures and video are labelled placeholders.</p>}
        {me && me.connected.images && me.balance < FEW_CREDITS && <p className="mt-6 text-center text-sm text-muted">{me.balance} credits left. <Link href="/billing" className="font-medium text-blue-deep underline underline-offset-4">Add more</Link></p>}
      </div>
      <Spotlight />
      <FeatureCards />
      <section aria-labelledby="recent" className="mb-14">
        <div className="mb-4 flex items-baseline justify-between"><h2 id="recent" className="text-2xl">Latest</h2>{frames.length > 0 && <Link href="/library" className="text-sm font-medium text-blue-deep underline-offset-4 hover:underline">Open library</Link>}</div>
        {jobs.isPending ? <SheetSkeleton /> : frames.length === 0 ? <Empty title="Nothing here yet" action={<Link href="/create" className="btn btn-primary">Make your first image</Link>}>You have {me?.balance ?? "some"} credits to start with.</Empty> : <ContactSheet frames={frames} />}
      </section>
      {projects && projects.length > 0 && <section aria-labelledby="projects"><h2 id="projects" className="mb-4 text-2xl">Projects</h2><ProjectGrid projects={projects.slice(0, 4)} /></section>}
    </>
  );
}

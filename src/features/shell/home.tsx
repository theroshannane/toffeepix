"use client";

import { AudioLines, Blocks, Clapperboard, Film, Image as ImageIcon, LayoutTemplate, Megaphone } from "lucide-react";
import Link from "next/link";
import { useJobs, useMe, useProjects } from "@/client/hooks";
import { Empty } from "@/components/ui";
import { CopilotForm } from "@/features/plans/copilot-form";
import { ContactSheet, SheetSkeleton } from "@/features/gallery/contact-sheet";
import { framesFromJobs } from "@/features/gallery/frames";
import { ProjectGrid } from "@/features/account/project-grid";
import { FeatureRail, PromoTiles, SectionHead, Spotlight } from "./highlights";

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
    <div className="space-y-14 sm:space-y-16">
      <section className="relative isolate overflow-hidden rounded-[24px] border border-line px-4 pt-12 pb-10 sm:px-8 sm:pt-16">
        <span className="absolute inset-0 -z-10 bg-[radial-gradient(70%_90%_at_50%_-10%,rgb(255_178_31/14%),transparent_65%)]" aria-hidden="true" />
        <div className="mx-auto max-w-3xl">
          <h1 className="caps rise text-center text-[clamp(2rem,1.3rem+2.6vw,3.6rem)]">What are we making,<br /><span className="text-accent">{firstName}?</span></h1>
          <div className="rise mt-7" style={{ animationDelay: "60ms" }}><CopilotForm compact /></div>
          <div className="rise mt-5 flex flex-wrap items-center justify-center gap-2" style={{ animationDelay: "120ms" }}>
            <span className="mr-1 text-sm text-muted">Or start with</span>
            {QUICK.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className="chip"><Icon size={16} className="text-muted" aria-hidden="true" />{label}</Link>)}
          </div>
          {me && !me.connected.images && <p className="mx-auto mt-6 max-w-xl rounded-xl border border-warn-line bg-warn-wash px-4 py-3 text-center text-sm text-warn"><strong className="font-semibold">Sample mode.</strong> No AI model is connected, so pictures and video are labelled placeholders.</p>}
          {me && me.connected.images && me.balance < FEW_CREDITS && <p className="mt-6 text-center text-sm text-muted">{me.balance} credits left. <Link href="/billing" className="font-medium text-accent-deep underline underline-offset-4">Add more</Link></p>}
        </div>
      </section>
      <FeatureRail />
      <PromoTiles isIn canBuy={me?.connected.payments ?? false} />
      <section aria-labelledby="recent">
        <SectionHead id="recent" title="Latest" more={frames.length > 0 ? { href: "/library", label: "Open library" } : undefined} />
        {jobs.isPending ? <SheetSkeleton /> : frames.length === 0 ? <Empty title="Nothing here yet" action={<Link href="/create" className="btn btn-primary">Make your first image</Link>}>You have {me?.balance ?? "some"} credits to start with.</Empty> : <ContactSheet frames={frames} />}
      </section>
      <Spotlight />
      {projects && projects.length > 0 && <section aria-labelledby="projects"><SectionHead id="projects" title="Projects" more={{ href: "/projects", label: "All projects" }} /><ProjectGrid projects={projects.slice(0, 4)} /></section>}
    </div>
  );
}

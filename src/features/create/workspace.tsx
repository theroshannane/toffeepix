"use client";

import { problem } from "@/client/api";
import { useJobs } from "@/client/hooks";
import { Empty, Problem } from "@/components/ui";
import { ContactSheet, SheetSkeleton } from "@/features/gallery/contact-sheet";
import { framesFromJobs } from "@/features/gallery/frames";
import { Composer } from "./composer";

export function CreateWorkspace({ start }: { start: string }) {
  const jobs = useJobs("&kind=visual");
  const frames = framesFromJobs(jobs.data ?? []);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
      <h1 className="sr-only">Create</h1>
      <Composer key={start} start={start} />
      <section aria-label="What you have made">
        {jobs.isError ? <Problem onRetry={() => void jobs.refetch()}>{problem(jobs.error)}</Problem>
          : jobs.isPending ? <SheetSkeleton />
          : frames.length === 0 ? <Empty title="Your first frame goes here">Describe something on the left. The price shows before you press Make.</Empty>
          : <ContactSheet frames={frames} />}
      </section>
    </div>
  );
}

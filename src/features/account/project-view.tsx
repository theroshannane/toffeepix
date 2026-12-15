"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Archive, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, problem, type Asset, type Project } from "@/client/api";
import { isActive, useAssets, useJobs, useProject } from "@/client/hooks";
import { Empty, Problem, useSay } from "@/components/ui";
import { ContactSheet, SheetSkeleton } from "@/features/gallery/contact-sheet";
import { framesFromAssets, framesFromJobs } from "@/features/gallery/frames";
import { ShareReview } from "./share-review";

export function ProjectView({ id }: { id: string }) {
  const project = useProject(id);
  const jobs = useJobs(`&projectId=${id}`);
  const assets = useAssets(`&projectId=${id}`);
  if (project.isError) return <Problem>{problem(project.error)}</Problem>;
  if (!project.data) return <SheetSkeleton />;
  const unfinished = (jobs.data ?? []).filter((j) => isActive(j) || j.status === "failed");
  const frames = [...framesFromJobs(unfinished), ...framesFromAssets(assets.data ?? [])];
  return (
    <>
      <Head key={project.data.updatedAt} project={project.data} assets={assets.data ?? []} />
      {assets.isPending ? <SheetSkeleton /> : frames.length === 0 ? <Empty title="Nothing in this project yet" action={<Link href={`/create?project=${id}`} className="btn btn-primary">Make something</Link>}>Make something new, or move files here from your library.</Empty> : <ContactSheet frames={frames} />}
    </>
  );
}

function Head({ project, assets }: { project: Project; assets: Asset[] }) {
  const client = useQueryClient();
  const say = useSay();
  const [name, setName] = useState(project.name);
  // The browser tab names the project, so several open projects can be told apart.
  useEffect(() => { const before = document.title; document.title = `${project.name} · ToffeePix`; return () => { document.title = before; }; }, [project.name]);
  const [brief, setBrief] = useState(project.brief);
  const [who, setWho] = useState(project.client);
  const save = useMutation({
    mutationFn: (json: Partial<{ name: string; brief: string; client: string; archived: boolean }>) => api(`/projects/${project.id}`, { method: "PATCH", json }),
    onSuccess: () => { for (const key of ["project", "projects"]) void client.invalidateQueries({ queryKey: [key] }); }, onError: (e) => say(problem(e), "bad"),
  });
  const keepName = () => { const next = name.trim(); if (!next) setName(project.name); else if (next !== project.name) save.mutate({ name: next }); };
  return (
    <div className="mb-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="min-w-0 flex-1 text-[30px] sm:text-[38px]"><input aria-label="Project name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} onBlur={keepName} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className="-ml-2 w-full rounded-xl bg-transparent px-2 py-1 hover:bg-paper focus:bg-surface" /></h1>
        <div className="flex gap-2">
          <button type="button" onClick={() => save.mutate({ archived: !project.archived })} className="btn btn-plain"><Archive size={18} />{project.archived ? "Reopen" : "Archive"}</button>
          <Link href={`/create?project=${project.id}`} className="btn btn-primary"><Plus size={18} />Make something</Link>
        </div>
      </div>
      <textarea aria-label="Project notes" value={brief} rows={2} maxLength={4000} placeholder="Add notes for this project" onChange={(e) => setBrief(e.target.value)} onBlur={() => { if (brief.trim() !== project.brief) save.mutate({ brief: brief.trim() }); }} className="mt-1 -ml-2 w-full max-w-2xl resize-none rounded-xl bg-transparent px-2 py-1 text-soft hover:bg-paper focus:bg-surface" />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 rounded-full border border-line bg-surface pl-4 text-sm text-muted focus-within:border-accent">For
          <input value={who} maxLength={120} placeholder="a client" onChange={(e) => setWho(e.target.value)} onBlur={() => { if (who.trim() !== project.client) save.mutate({ client: who.trim() }); }} className="min-h-[40px] w-40 rounded-full bg-transparent pr-4 text-ink outline-none" />
        </label>
        <ShareReview projectId={project.id} assets={assets} />
      </div>
    </div>
  );
}

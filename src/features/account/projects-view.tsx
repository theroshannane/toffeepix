"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, problem } from "@/client/api";
import { useProjects } from "@/client/hooks";
import { Choice, Dialog, Empty, Field, Problem } from "@/components/ui";
import { SheetSkeleton } from "@/features/gallery/contact-sheet";
import { PageHead } from "@/features/shell/shell";
import { ProjectGrid } from "./project-grid";

export function ProjectsView() {
  const [which, setWhich] = useState<"open" | "archived">("open");
  const [making, setMaking] = useState(false);
  const [name, setName] = useState("");
  const router = useRouter();
  const client = useQueryClient();
  const list = useProjects(which === "archived");
  const make = useMutation({ mutationFn: () => api<{ id: string }>("/projects", { json: { name } }), onSuccess: ({ id }) => { void client.invalidateQueries({ queryKey: ["projects"] }); router.push(`/projects/${id}`); } });
  const submit = (e: FormEvent) => { e.preventDefault(); if (name.trim()) make.mutate(); };
  const start = <button type="button" className="btn btn-primary" onClick={() => setMaking(true)}><Plus size={18} />New project</button>;

  return (
    <>
      <PageHead title="Projects" action={start} />
      <div className="mb-6 w-56"><Choice label="Show" hideLabel value={which} onChange={setWhich} options={[{ value: "open", label: "Open" }, { value: "archived", label: "Archived" }]} /></div>
      {list.isError ? <Problem onRetry={() => void list.refetch()}>{problem(list.error)}</Problem> : list.isPending ? <SheetSkeleton />
        : list.data.length > 0 ? <ProjectGrid projects={list.data} />
        : which === "archived" ? <p className="py-8 text-muted">Nothing archived.</p>
        : <Empty title="Keep work together" action={start}>A project holds everything for one client, launch or idea.</Empty>}
      <Dialog open={making} onClose={() => setMaking(false)} title="New project">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="Name">{(ids) => <input {...ids} className="input" autoFocus required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Summer launch" />}</Field>
          {make.isError && <Problem>{problem(make.error)}</Problem>}
          <button type="submit" disabled={!name.trim() || make.isPending} className="btn btn-primary">Create project</button>
        </form>
      </Dialog>
    </>
  );
}

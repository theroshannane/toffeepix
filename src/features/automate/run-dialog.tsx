"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, problem, type FlowPrice, type Workflow } from "@/client/api";
import { useMe, useProjects } from "@/client/hooks";
import { Dialog, Field, Problem, Spinner } from "@/components/ui";
import type { Step } from "@/lib/workflow";
import { areFilled, Inputs, startInputs } from "./inputs";

export const useFlowPrice = (steps: readonly Step[], key: string) => useQuery({ queryKey: ["flow-price", key, JSON.stringify(steps.map((s) => [s.id, s.kind, s.set.quality, s.set.aspect, s.set.seconds, s.set.use, s.set.tool, s.set.agent, s.set.picture, s.set.pictures]))], queryFn: () => api<FlowPrice>("/workflows/price", { json: { steps } }), placeholderData: (old) => old, staleTime: 30_000 });

/** The most a run may spend. */
export function Limit({ value, onChange, price }: { value: number; onChange: (n: number) => void; price: FlowPrice | undefined }) {
  const about = price ? (price.total === 0 ? "Free to run." : `About ${price.total} credits. You have ${price.balance}.`) : "";
  return <Field label="Never spend more than" hint={`${about} Anything past this asks you first.`.trim()}>{(f) => <div className="relative"><input {...f} type="number" min={0} max={2000} className="input nums pr-20" value={value} onChange={(e) => onChange(Math.min(2000, Math.max(0, Math.round(Number(e.target.value)) || 0)))} /><span className="pointer-events-none absolute inset-y-0 right-4 grid place-items-center text-sm text-muted">credits</span></div>}</Field>;
}

/** Asks for what a workflow needs, then starts it. */
export function RunDialog({ flow, onClose }: { flow: Pick<Workflow, "id" | "name" | "steps">; onClose: () => void }) {
  const router = useRouter();
  const client = useQueryClient();
  const { data: price } = useFlowPrice(flow.steps, flow.id);
  const { data: projects } = useProjects();
  const { data: me } = useMe();
  const canBuy = me?.connected.payments ?? false;
  const [inputs, setInputs] = useState(() => startInputs(flow.steps));
  const [limit, setLimit] = useState<number | null>(null);
  const [projectId, setProjectId] = useState("");
  const budget = limit ?? price?.suggested ?? 0;
  const start = useMutation({
    mutationFn: () => api<{ id: string }>(`/workflows/${flow.id}/run`, { json: { inputs, budget, projectId: projectId || null } }),
    onSuccess: ({ id }) => { for (const key of ["runs", "workflows"]) void client.invalidateQueries({ queryKey: [key] }); router.push(`/runs/${id}`); },
  });
  const isShort = price && price.total > price.balance;
  return (
    <Dialog open onClose={onClose} title={`Run "${flow.name}"`}>
      <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); start.mutate(); }}>
        <Inputs steps={flow.steps} value={inputs} onChange={setInputs} />
        {projects && projects.length > 0 && <Field label="Keep the files in">{(f) => <select {...f} className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)}><option value="">No project</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}</Field>}
        <Limit value={budget} onChange={setLimit} price={price} />
        {isShort && <p className="rounded-xl bg-warn-wash px-3 py-2.5 text-sm text-warn">You may run out part way. {canBuy ? <Link href="/billing" className="font-medium underline underline-offset-4">Add credits</Link> : "Lower the limit or the quality to be safe."}</p>}
        {start.isError && <Problem>{problem(start.error)}</Problem>}
        <button type="submit" disabled={!price || start.isPending || start.isSuccess || !areFilled(flow.steps, inputs)} className="btn btn-primary">{start.isPending || start.isSuccess ? <Spinner label="Starting" /> : <Play size={17} />}Start</button>
      </form>
    </Dialog>
  );
}

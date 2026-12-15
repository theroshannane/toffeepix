"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, problem, type Workflow } from "@/client/api";
import { useRuns, useWorkflows } from "@/client/hooks";
import { Problem, Spinner, useSay } from "@/components/ui";
import { PageHead } from "@/features/shell/shell";
import { RECIPES, type Recipe } from "@/lib/recipes";
import { MiniMap } from "./flow-map";
import { RunBadge, RunList } from "./run-list";
import { saySchedule } from "./schedule-dialog";

function Mine({ flow }: { flow: Workflow }) {
  return (
    <li>
      <Link href={`/workflows/${flow.id}`} className="card group block overflow-hidden transition-shadow hover:shadow-lift">
        <span className="light-table grid h-36 place-items-center overflow-hidden px-4"><span className="max-w-full overflow-hidden mask-[linear-gradient(90deg,#000_80%,transparent)]"><MiniMap steps={flow.steps} /></span></span>
        <span className="flex items-center gap-3 px-5 py-4"><span className="min-w-0 flex-1"><span className="display block truncate text-lg font-medium">{flow.name}</span><span className="flex items-center gap-1.5 truncate text-sm text-muted">{flow.schedule ? <><CalendarClock size={15} />{saySchedule(flow.schedule)}</> : `${flow.steps.length} ${flow.steps.length === 1 ? "step" : "steps"}`}</span></span>{flow.last && <RunBadge status={flow.last.status} />}</span>
      </Link>
    </li>
  );
}

export function WorkflowsView() {
  const router = useRouter();
  const client = useQueryClient();
  const say = useSay();
  const { data, isPending, isError, error, refetch } = useWorkflows();
  const { data: recent } = useRuns();
  const create = useMutation({
    mutationFn: (from: Pick<Recipe, "name" | "steps"> & { id?: string }) => api<Workflow>("/workflows", { json: { name: from.name, steps: from.steps } }),
    onSuccess: ({ id }) => { void client.invalidateQueries({ queryKey: ["workflows"] }); router.push(`/workflows/${id}`); }, onError: (e) => say(problem(e), "bad"),
  });
  const busy = create.isPending || create.isSuccess;
  const waiting = recent?.filter((r) => r.status === "waiting") ?? [];
  const blank = <button type="button" disabled={busy} onClick={() => create.mutate({ name: "New workflow", steps: [] })} className="btn btn-primary">{busy ? <Spinner label="Opening" /> : <Plus size={18} />}New workflow</button>;
  return (
    <>
      <PageHead title="Set it up once" action={blank}>Join steps together, then run them again whenever you like, or on a timetable. Anything that costs credits has a limit you choose.</PageHead>
      {waiting.length > 0 && <section aria-labelledby="waiting" className="mb-10"><h2 id="waiting" className="mb-3 text-xl">Waiting for you</h2><RunList runs={waiting} /></section>}
      {isError ? <Problem onRetry={() => void refetch()}>{problem(error)}</Problem>
        : isPending ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">{[0, 1, 2].map((i) => <div key={i} className="developing h-56 rounded-[22px]" />)}</div>
        : data.length > 0 && <section aria-labelledby="mine" className="mb-12"><h2 id="mine" className="mb-4 text-2xl">Yours</h2><ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data.map((flow) => <Mine key={flow.id} flow={flow} />)}</ul></section>}
      <section aria-labelledby="start" className="mb-12">
        <div className="mb-4 flex items-baseline justify-between gap-4"><h2 id="start" className="text-2xl">Start from one of these</h2><Link href="/templates" className="text-sm font-medium text-accent-deep underline-offset-4 hover:underline">More templates</Link></div>
        <ul className="overflow-hidden rounded-[22px] border">{RECIPES.map((r) => (
          <li key={r.id} className="border-b last:border-b-0">
            <button type="button" disabled={busy} onClick={() => create.mutate(r)} className="grid w-full items-center gap-x-8 gap-y-3 px-5 py-4 text-left transition-colors hover:bg-paper md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
              <span><span className="display block text-lg font-medium">{r.name}</span><span className="block text-sm text-muted">{r.about}</span></span>
              <span className="block overflow-hidden mask-[linear-gradient(90deg,#000_88%,transparent)]"><MiniMap steps={r.steps} /></span>
            </button>
          </li>
        ))}</ul>
      </section>
      {recent && recent.length > 0 && <section aria-labelledby="recent"><div className="mb-3 flex items-baseline justify-between gap-4"><h2 id="recent" className="text-2xl">Lately</h2><Link href="/runs" className="text-sm font-medium text-accent-deep underline-offset-4 hover:underline">See everything</Link></div><RunList runs={recent.slice(0, 5)} /></section>}
    </>
  );
}

"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Play, Plus, Trash2, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, problem, type Workflow } from "@/client/api";
import { useRuns, useWorkflow } from "@/client/hooks";
import { useEdits } from "@/client/use-edits";
import { Problem, useSay } from "@/components/ui";
import { inCredits } from "@/features/gallery/frames";
import { MAX_FLOW_STEPS, newStep, problemsIn, type Setting, type Step, type StepKind } from "@/lib/workflow";
import { AddStep } from "./add-step";
import { FlowMap } from "./flow-map";
import { RunDialog, useFlowPrice } from "./run-dialog";
import { RunList } from "./run-list";
import { saySchedule, ScheduleDialog } from "./schedule-dialog";
import { StepForm } from "./step-form";

type Draft = Pick<Workflow, "name" | "description" | "steps">;

export function WorkflowPage({ id }: { id: string }) {
  const { data, isError, error } = useWorkflow(id);
  if (isError) return <Problem>{problem(error)}</Problem>;
  if (!data) return <div className="developing h-[60dvh] rounded-[26px]" aria-busy="true" aria-label="Loading" />;
  return <Editor key={data.id} flow={data} />;
}

/** Takes a step out, along with every mention of it. */
function without(steps: Step[], id: string): Step[] {
  const clean = (value: Setting): Setting => (Array.isArray(value) ? value.filter((v) => v !== id) : typeof value === "string" ? (value === id ? "" : value.replaceAll(new RegExp(`\\{\\{\\s*${id}\\s*\\}\\}`, "g"), "")) : value);
  return steps.filter((s) => s.id !== id).map((s) => ({ ...s, ...(s.when?.step === id ? { when: undefined } : {}), set: Object.fromEntries(Object.entries(s.set).map(([k, v]) => [k, clean(v)])) }));
}

function Editor({ flow }: { flow: Workflow }) {
  const client = useQueryClient();
  const router = useRouter();
  const say = useSay();
  const { value, change, undo, canUndo, isSaved, save } = useEdits<Draft>(`/workflows/${flow.id}`, { name: flow.name, description: flow.description, steps: flow.steps });
  const [picked, setPicked] = useState<string | null>(flow.steps[0]?.id ?? null);
  const [panel, setPanel] = useState<"add" | "run" | "schedule" | null>(null);
  const [asking, setAsking] = useState(false);
  const [kept, setKept] = useState(flow);
  const side = useRef<HTMLElement>(null);
  const { steps } = value;
  const problems = useMemo(() => problemsIn(steps), [steps]);
  const { data: price } = useFlowPrice(steps, flow.id);
  const { data: history } = useRuns(`&workflowId=${flow.id}`);
  const step = steps.find((s) => s.id === picked) ?? null;
  const broken = Object.keys(problems).length;

  // The list elsewhere shows names and steps, so it is refreshed on the way out.
  useEffect(() => () => { void client.invalidateQueries({ queryKey: ["workflows"] }); void client.removeQueries({ queryKey: ["workflow", flow.id] }); }, [client, flow.id]);

  const edit = (next: (list: Step[]) => Step[], group?: string) => change((v) => ({ ...v, steps: next(v.steps) }), group);
  const pick = (id: string) => { setPicked(id); if (window.matchMedia("(max-width: 1023px)").matches) side.current?.scrollIntoView({ block: "start" }); };
  const add = (kind: StepKind) => {
    setPanel(null);
    if (steps.length >= MAX_FLOW_STEPS) return say(`A workflow holds up to ${MAX_FLOW_STEPS} steps`, "bad");
    const made = newStep(kind, steps);
    const at = step ? steps.indexOf(step) + 1 : steps.length;
    edit((list) => [...list.slice(0, at), made, ...list.slice(at)]);
    pick(made.id);
  };
  const move = (by: 1 | -1) => edit((list) => { const i = list.findIndex((s) => s.id === picked); const to = i + by; if (i < 0 || to < 0 || to >= list.length) return list; const next = [...list]; [next[i], next[to]] = [next[to]!, next[i]!]; return next; });
  const drop = () => { const i = steps.findIndex((s) => s.id === picked); if (picked) edit((list) => without(list, picked)); setPicked(steps[i + 1]?.id ?? steps[i - 1]?.id ?? null); };
  const open = async (what: "run" | "schedule") => { await save(); setPanel(what); };
  const remove = useMutation({ mutationFn: () => api(`/workflows/${flow.id}`, { method: "DELETE" }), onSuccess: () => { void client.invalidateQueries({ queryKey: ["workflows"] }); router.push("/workflows"); }, onError: (e) => say(problem(e), "bad") });
  const schedule = broken > 0 ? null : kept.schedule;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <h1 className="min-w-0 flex-1 basis-60 text-[26px] sm:text-[32px]"><input aria-label="Name of this workflow" value={value.name} maxLength={80} onChange={(e) => change((v) => ({ ...v, name: e.target.value || " " }), "name")} className="-mx-2 w-full rounded-xl px-2 py-1 hover:bg-paper focus:bg-surface" /></h1>
        <span className="hidden text-[13px] text-muted sm:inline" aria-live="polite">{isSaved ? "Saved" : "Saving"}</span>
        <button type="button" onClick={undo} disabled={!canUndo} aria-label="Undo" className="btn btn-quiet btn-icon"><Undo2 size={19} /></button>
        {asking ? <span className="flex items-center gap-1 text-sm">Delete?<button type="button" onClick={() => remove.mutate()} disabled={remove.isPending} className="btn btn-danger btn-small">Delete</button><button type="button" onClick={() => setAsking(false)} className="btn btn-quiet btn-small">Keep</button></span> : <button type="button" onClick={() => setAsking(true)} aria-label="Delete this workflow" className="btn btn-danger btn-icon"><Trash2 size={18} /></button>}
        <button type="button" onClick={() => void open("schedule")} disabled={broken > 0 || steps.length === 0} className="btn btn-plain"><CalendarClock size={18} />{schedule ? saySchedule(schedule) : "Schedule"}</button>
        <button type="button" onClick={() => void open("run")} disabled={broken > 0 || steps.length === 0} className="btn btn-primary"><Play size={17} />Run</button>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          <div className="light-table rounded-[26px] p-4 sm:p-7">
            {steps.length === 0 ? <p className="py-16 text-center text-soft">Start with a step. Each one hands its work to the next.</p> : <FlowMap steps={steps} picked={picked} onPick={pick} problems={problems} prices={price?.steps} />}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2"><button type="button" onClick={() => setPanel("add")} className="btn btn-plain"><Plus size={18} />Add a step</button>{price && price.total > 0 && <span className="nums text-sm text-muted">About {inCredits(price.total)} a run</span>}{broken > 0 && <span className="text-sm text-red-deep">{broken === 1 ? "One step needs" : `${broken} steps need`} something before it can run</span>}</div>
          </div>
          {history && history.length > 0 && <section aria-labelledby="history" className="mt-9"><h2 id="history" className="mb-3 text-xl">What it has done</h2><RunList runs={history} /></section>}
        </div>
        <aside ref={side} className="card scroll-mt-20 p-5 lg:sticky lg:top-[76px] lg:max-h-[calc(100dvh-100px)] lg:overflow-y-auto" aria-label="The chosen step">
          {step ? <StepForm key={step.id} step={step} steps={steps} problem={problems[step.id]} price={price?.steps[step.id]} onChange={(next, group) => edit((list) => list.map((s) => (s.id === step.id ? { ...s, ...next } : s)), group)} onMove={move} onRemove={drop} /> : <p className="py-10 text-center text-sm text-muted">Choose a step to change it.</p>}
        </aside>
      </div>
      {panel === "add" && <AddStep onPick={add} onClose={() => setPanel(null)} />}
      {panel === "run" && <RunDialog flow={{ id: flow.id, name: value.name, steps }} onClose={() => setPanel(null)} />}
      {panel === "schedule" && <ScheduleDialog flow={{ ...kept, steps }} onClose={() => setPanel(null)} onSaved={setKept} />}
    </>
  );
}

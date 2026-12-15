"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CircleX, Copy, RotateCcw, Square } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, problem, type RunDetail } from "@/client/api";
import { refreshWork, useRun } from "@/client/hooks";
import { Problem, Spinner, useSay } from "@/components/ui";
import { ContactSheet } from "@/features/gallery/contact-sheet";
import { framesFromAssets, framesFromJobs, inCredits } from "@/features/gallery/frames";
import type { AgentRun, FlowRun, StepState, Turn } from "@/lib/workflow";
import { AskCard } from "./ask-card";
import { FlowMap } from "./flow-map";
import { RunBadge } from "./run-list";

function CopyButton({ text }: { text: string }) {
  const say = useSay();
  return <button type="button" onClick={() => void navigator.clipboard.writeText(text).then(() => say("Copied"))} className="btn btn-quiet btn-small"><Copy size={16} />Copy</button>;
}

/** Text an agent wrote, with the pages it made as links. */
function Prose({ text }: { text: string }) {
  const parts = text.split(/(\/designs\/[0-9a-f-]{36})/);
  return <div className="max-w-[70ch] text-[16px] leading-relaxed whitespace-pre-wrap">{parts.map((p, i) => (i % 2 === 1 ? <Link key={i} href={p} className="font-medium text-accent-deep underline underline-offset-4">open the design</Link> : p))}</div>;
}

export function RunPage({ id }: { id: string }) {
  const { data, isError, error } = useRun(id);
  if (isError) return <Problem>{problem(error)}</Problem>;
  if (!data) return <div className="developing h-[60dvh] rounded-[26px]" aria-busy="true" aria-label="Loading" />;
  return <RunView run={data} />;
}

function RunView({ run }: { run: RunDetail }) {
  const client = useQueryClient();
  const say = useSay();
  const isGoing = run.status === "running" || run.status === "waiting";
  const refresh = () => { refreshWork(client); for (const key of ["run", "runs", "workflows"]) void client.invalidateQueries({ queryKey: [key] }); };
  const act = useMutation({ mutationFn: (what: "stop" | "retry") => api(`/runs/${run.id}/${what}`, { method: "POST" }), onSuccess: refresh, onError: (e) => say(problem(e), "bad") });

  const was = useRef(run.status);
  useEffect(() => { if (was.current !== run.status) { was.current = run.status; refreshWork(client); void client.invalidateQueries({ queryKey: ["runs"] }); } }, [run.status, client]);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-72">
          <p className="mb-1 text-sm text-muted">{run.workflowId ? <Link href={`/workflows/${run.workflowId}`} className="font-medium text-accent-deep underline-offset-4 hover:underline">Open the workflow</Link> : run.parentId ? <Link href={`/runs/${run.parentId}`} className="font-medium text-accent-deep underline-offset-4 hover:underline">Part of another run</Link> : "An agent at work"}</p>
          <h1 className="line-clamp-2 text-[26px] sm:text-[32px]">{run.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted"><RunBadge status={run.status} /><span className="nums">{inCredits(run.spent)} of {run.budget} spent</span></p>
        </div>
        {isGoing && <button type="button" onClick={() => act.mutate("stop")} disabled={act.isPending} className="btn btn-plain"><Square size={15} />Stop</button>}
        {run.status === "failed" && <button type="button" onClick={() => act.mutate("retry")} disabled={act.isPending} className="btn btn-primary">{act.isPending ? <Spinner label="Starting" /> : <RotateCcw size={17} />}Try again from here</button>}
      </div>
      {!isGoing && run.note && <p className={`mb-6 flex items-start gap-2.5 rounded-2xl px-4 py-3 ${run.status === "failed" ? "bg-red-wash text-red-deep" : "bg-paper text-soft"}`}>{run.status === "failed" && <CircleX size={19} className="mt-0.5 shrink-0" />}<span className="whitespace-pre-wrap">{run.note}</span></p>}
      {run.children.filter((c) => c.status === "waiting").map((c) => <p key={c.id} className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl bg-violet-wash px-5 py-3.5 text-sm font-medium text-violet-deep"><span className="min-w-0 flex-1">An agent in this workflow needs you.</span><Link href={`/runs/${c.id}`} className="btn btn-violet btn-small">See what it asks</Link></p>)}
      {run.content.type === "flow" ? <FlowBody run={run} content={run.content} /> : <AgentBody run={run} content={run.content} />}
    </>
  );
}

function FlowBody({ run, content }: { run: RunDetail; content: FlowRun }) {
  const [picked, setPicked] = useState<string | null>(null);
  const asking = content.steps.filter((s) => content.states[s.id]?.status === "asking");
  const frames = framesFromJobs(run.jobs);
  const words = content.steps.flatMap((s): { id: string; name: string; text: string; state: StepState }[] => { const state = content.states[s.id]; const text = state?.error ?? state?.value?.text; return state && text && s.kind !== "text-in" ? [{ id: s.id, name: s.name, text, state }] : []; });
  const pick = (id: string) => { setPicked(id); document.getElementById(`said-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }); };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
      {asking.map((s) => <AskCard key={`${s.id}${content.states[s.id]!.at}${content.states[s.id]!.ask?.why}`} runId={run.id} step={s.id} from={s.name} ask={content.states[s.id]!.ask!} files={run.files} balance={run.balance} />)}
      <div className="light-table rounded-[26px] p-4 sm:p-7"><FlowMap steps={content.steps} states={content.states} picked={picked} onPick={pick} /></div>
      {frames.length > 0 && <section aria-labelledby="made"><h2 id="made" className="mb-4 text-2xl">What it made</h2><ContactSheet frames={frames} /></section>}
      {words.length > 0 && <section aria-labelledby="words"><h2 id="words" className="mb-4 text-2xl">What it wrote</h2><div className="grid gap-3">{words.map((w) => <details key={w.id} id={`said-${w.id}`} open={w.id === picked || w.state.status === "failed"} className="card group px-5 py-4"><summary className="justify-between font-medium">{w.name}</summary><div className="mt-3 flex flex-col items-start gap-2"><Prose text={w.text} />{w.state.status === "done" && <CopyButton text={w.text} />}</div></details>)}</div></section>}
    </div>
  );
}

function TurnRow({ turn, run, index }: { turn: Turn; run: RunDetail; index: number }) {
  const files = turn.files.flatMap((id) => run.files.find((f) => f.id === id) ?? []);
  const jobs = run.jobs.filter((j) => turn.jobIds.includes(j.id));
  const frames = jobs.length > 0 ? framesFromJobs(jobs) : turn.tool === "find_files" ? [] : framesFromAssets(files);
  const isQuiet = ["read_site", "look", "read_brand", "find_files"].includes(turn.tool);
  return (
    <li className="relative pb-7 pl-11 last:pb-0">
      <span aria-hidden="true" className="absolute top-8 bottom-0 left-[15px] w-px bg-line" />
      <span className={`nums absolute top-0 left-0 grid size-8 place-items-center rounded-full text-[13px] font-semibold ${turn.status === "running" ? "bg-accent-wash text-accent-deep" : turn.status === "failed" || turn.status === "refused" ? "bg-red-wash text-red-deep" : "bg-raised text-soft"}`}>{turn.status === "running" && jobs.length === 0 ? <Spinner label="Working" /> : index + 1}</span>
      <p className="pt-1">{turn.say}</p>
      {frames.length > 0 && <div className="mt-3"><ContactSheet bare frames={frames} /></div>}
      {turn.status === "refused" && <p className="mt-1 text-sm text-muted">You said no{turn.text && turn.text !== "No." ? `: ${turn.text}` : ""}.</p>}
      {turn.status === "failed" && <p className="mt-1 text-sm text-red-deep">{turn.text}</p>}
      {turn.status === "done" && turn.text && turn.text !== "Made." && (isQuiet ? <details className="mt-1"><summary className="text-sm font-medium text-accent-deep">What it found</summary><p className="mt-2 max-h-64 max-w-[75ch] overflow-y-auto rounded-xl bg-paper p-3.5 text-sm whitespace-pre-wrap text-soft">{turn.text}</p></details> : <div className="mt-1 text-soft"><Prose text={turn.text} /></div>)}
    </li>
  );
}

function AgentBody({ run, content }: { run: RunDetail; content: AgentRun }) {
  const last = content.turns.at(-1);
  const results = content.results.flatMap((id) => run.files.find((f) => f.id === id) ?? []);
  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <p className="rounded-[20px] bg-paper px-5 py-4 whitespace-pre-wrap"><span className="mb-1 block text-sm text-muted">You asked</span>{content.task}</p>
      {content.turns.length > 0 && <ol>{content.turns.map((t, i) => <TurnRow key={t.at} turn={t} run={run} index={i} />)}</ol>}
      {run.status === "running" && last?.status !== "running" && <p className="flex items-center gap-3 text-muted"><Spinner label="Thinking" />Thinking</p>}
      {run.status === "waiting" && last?.ask && <AskCard key={`${last.at}${last.ask.why}`} runId={run.id} from={content.agent.name} ask={last.ask} files={run.files} balance={run.balance} />}
      {content.answer && run.status === "done" && <section className="card grid gap-4 p-6" aria-label="Its answer"><Prose text={content.answer} /><div><CopyButton text={content.answer} /></div>{results.length > 0 && <ContactSheet frames={framesFromAssets(results)} />}</section>}
    </div>
  );
}

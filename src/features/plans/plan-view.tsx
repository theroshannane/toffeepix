"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, LayoutTemplate } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api, problem, type Plan, type PlanStep } from "@/client/api";
import { isActive, refreshWork, usePlan } from "@/client/hooks";
import { Problem, Spinner, Ticket, useSay } from "@/components/ui";
import { ContactSheet, SheetSkeleton } from "@/features/gallery/contact-sheet";
import { framesFromJobs } from "@/features/gallery/frames";
import { PageHead } from "@/features/shell/shell";
import { CampaignCopy } from "./campaign-copy";
import { PieceCard } from "./piece-card";
import { NotEnoughCredits } from "@/features/account/not-enough-credits";

export function PlanView({ id }: { id: string }) {
  const query = usePlan(id);
  if (query.isError) return <Problem onRetry={() => void query.refetch()}>{problem(query.error)}</Problem>;
  if (!query.data) return <SheetSkeleton />;
  return <Loaded plan={query.data} />;
}

function Loaded({ plan }: { plan: Plan }) {
  const client = useQueryClient();
  const say = useSay();
  const [change, setChange] = useState("");
  const { content, quote } = plan;
  const keep = (next: Plan) => client.setQueryData(["plan", plan.id], next);
  const bad = (e: unknown) => say(problem(e), "bad");

  const edit = useMutation({ mutationFn: (steps: PlanStep[]) => api<Plan>(`/plans/${plan.id}`, { method: "PATCH", json: { steps } }), onSuccess: keep, onError: bad });
  const revise = useMutation({ mutationFn: () => api<Plan>(`/plans/${plan.id}/revise`, { json: { instruction: change } }), onSuccess: (next) => { keep(next); setChange(""); say("Plan updated"); }, onError: bad });
  const approve = useMutation({
    mutationFn: () => api<Plan>(`/plans/${plan.id}/approve`, { json: { total: quote.total } }),
    onSuccess: (next) => { keep(next); refreshWork(client); void client.invalidateQueries({ queryKey: ["plans"] }); say("Approved. Making everything now."); window.scrollTo({ top: 0 }); },
    onError: () => void client.invalidateQueries({ queryKey: ["plan", plan.id] }),
  });
  const submitChange = (e: FormEvent) => { e.preventDefault(); if (change.trim().length >= 3) revise.mutate(); };

  const isDraft = plan.status === "draft";
  const pieces = content.steps.filter((s) => s.include).length;
  const enough = quote.total <= plan.balance;
  const busy = edit.isPending || revise.isPending || approve.isPending;

  return (
    <>
      <PageHead title={content.title} action={!isDraft && <div className="flex gap-2">{plan.projectId && <Link href={`/projects/${plan.projectId}`} className="btn btn-plain">Open project</Link>}<a href={`/api/v1/plans/${plan.id}/export`} className="btn btn-primary"><Download size={18} />Download all</a></div>}>{content.summary}</PageHead>

      {plan.sample && <p className="mb-6 rounded-2xl border border-warn-line bg-warn-wash px-4 py-3 text-sm text-warn"><strong className="font-semibold">This is a sample plan.</strong> No AI writing model is connected yet, so the words are placeholders.</p>}
      {content.notes?.map((note) => <p key={note} className="mb-4 text-sm text-muted">Note: {note}</p>)}

      {!isDraft && <section aria-label="What is being made" className="mb-12">{plan.jobs.some(isActive) && <p className="mb-3 flex items-center gap-2 font-medium"><Spinner label="Working" />{plan.jobs.filter((j) => !isActive(j)).length} of {plan.jobs.length} ready</p>}<ContactSheet frames={framesFromJobs(plan.jobs)} /></section>}

      {isDraft && (
        <>
          <dl className="mb-8 grid gap-x-8 gap-y-4 border-y border-line py-5 sm:grid-cols-3">{[["Goal", content.objective], ["For", content.audience], ["Look", content.style]].map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="mt-0.5">{v}</dd></div>)}</dl>
          {content.questions.length > 0 && <div className="mb-8 rounded-2xl bg-violet-wash p-5"><p className="font-semibold">It would help to know</p><ul className="mt-2 list-disc space-y-1 pl-5">{content.questions.map((q) => <li key={q}>{q}</li>)}</ul><p className="mt-2 text-sm text-muted">Answer in the box below, or carry on without.</p></div>}
        </>
      )}

      {content.campaign && <><CampaignCopy campaign={content.campaign} /><p className="-mt-4 mb-12"><Link href={`/designs?${new URLSearchParams({ plan: plan.id, words: content.summary })}`} className="btn btn-plain"><LayoutTemplate size={18} />Make editable posts from this</Link></p></>}

      {isDraft && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <section aria-labelledby="pieces">
            <h2 id="pieces" className="mb-4 text-2xl">What will be made</h2>
            <ol className="flex flex-col gap-3">{content.steps.map((step, i) => <PieceCard key={`${step.id}:${step.prompt}`} step={step} index={i} price={quote.steps.find((q) => q.id === step.id)} disabled={busy} onChange={(next) => edit.mutate(content.steps.map((s) => (s.id === next.id ? next : s)))} />)}</ol>
            <form onSubmit={submitChange} className="mt-6">
              <label htmlFor="change" className="mb-1.5 block text-sm font-medium">Change the plan</label>
              <div className="flex gap-2"><input id="change" className="input" value={change} maxLength={1000} onChange={(e) => setChange(e.target.value)} placeholder="Make it warmer, and add a story version" /><button type="submit" disabled={busy || change.trim().length < 3} className="btn btn-plain">{revise.isPending ? <Spinner label="Updating" /> : "Update"}</button></div>
            </form>
          </section>
          <aside className="card sticky bottom-20 z-10 flex flex-col gap-3 p-5 lg:top-24 lg:bottom-auto" aria-label="Price and approval">
            <Ticket tone="violet" credits={quote.total} label={`${pieces} ${pieces === 1 ? "piece" : "pieces"}`} note={enough ? `Leaves you ${plan.balance - quote.total} of ${plan.balance}` : `You have ${plan.balance}`} />
            {approve.isError && <Problem>{problem(approve.error)}</Problem>}
            {pieces === 0 ? <p className="text-sm text-muted">Choose at least one piece.</p>
              : !quote.canRun ? <Problem>Some pieces need a model that is not connected yet.</Problem>
              : !enough ? <><NotEnoughCredits need={quote.total} have={plan.balance} hint={false} /><p className="text-center text-[13px] text-muted">Or leave out a piece, or lower its quality.</p></>
              : <button type="button" onClick={() => approve.mutate()} disabled={busy} className="btn btn-violet min-h-[50px] text-base">{approve.isPending ? <Spinner label="Starting" /> : null}Approve and make</button>}
            <p className="text-center text-[13px] text-muted">Nothing is spent until you approve.</p>
          </aside>
        </div>
      )}
    </>
  );
}

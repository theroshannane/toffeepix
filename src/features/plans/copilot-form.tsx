"use client";

import { useMutation } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { WaitNote } from "./wait-note";
import { api, problem } from "@/client/api";
import { Choice, Problem, Spinner } from "@/components/ui";
import { QUALITY_LABEL } from "@/features/create/labels";
import { QUALITIES, type Quality } from "@/lib/models";
import { BrandSelect } from "./brand-select";

const STARTERS = ["Three product photos of a handmade candle for my online shop", "A 10 second video advert for a weekend yoga class", "Square and story posts for a cafe's new winter menu"];

/** Say what you want. You get a plan and a price, not a bill. */
export function CopilotForm({ compact }: { compact?: boolean }) {
  const router = useRouter();
  const [request, setRequest] = useState("");
  const [quality, setQuality] = useState<Quality>("standard");
  const [brandId, setBrandId] = useState("");
  const draft = useMutation({ mutationFn: () => api<{ id: string }>("/plans", { json: { kind: "copilot", request, quality, brandId: brandId || null } }), onSuccess: ({ id }) => router.push(`/plans/${id}`) });
  const busy = draft.isPending || draft.isSuccess;
  const submit = (e: FormEvent) => { e.preventDefault(); if (!busy && request.trim().length >= 6) draft.mutate(); };

  return (
    <form onSubmit={submit} className="rounded-[28px] bg-[linear-gradient(160deg,rgb(169_139_255/12%),rgb(255_178_31/6%)_55%,transparent)] p-2 shadow-rest ring-1 ring-line">
      <div className="rounded-[21px] bg-surface p-4 shadow-rest sm:p-5">
        <label htmlFor="request" className={compact ? "sr-only" : "display text-lg font-medium"}>What do you need?</label>
        <textarea id="request" value={request} onChange={(e) => setRequest(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit(e); }} maxLength={4000} rows={compact ? 2 : 4} placeholder="Say it the way you would to a designer" className="block w-full resize-none border-0 bg-transparent text-[17px] leading-relaxed outline-none" />
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          {compact ? <p className="text-sm text-muted">You see the plan and the price first.</p> : <div className="w-full max-w-[290px]"><Choice<Quality> label="Quality" hideLabel value={quality} onChange={setQuality} options={QUALITIES.map((q) => ({ value: q, label: QUALITY_LABEL[q] }))} /></div>}
          <button type="submit" disabled={busy || request.trim().length < 6} className="btn btn-violet">{busy ? <><Spinner label="Planning" />Planning</> : <>Plan it<ArrowRight size={18} /></>}</button>
        </div>
      </div>
      <div className="flex flex-col gap-3 px-3 pt-3 pb-2 empty:hidden">
        {draft.isError && <Problem>{problem(draft.error)}</Problem>}
        {draft.isPending && <WaitNote doing="Writing your plan and pricing each piece" className="text-sm text-muted" />}
        {!compact && <BrandSelect value={brandId} onChange={setBrandId} />}
        {request === "" && <div className="flex flex-wrap gap-2">{STARTERS.map((text) => <button key={text} type="button" onClick={() => setRequest(text)} className="rounded-full border border-violet/30 bg-surface/70 px-3.5 py-2 text-left text-[13px] transition-colors hover:border-violet hover:bg-surface">{text}</button>)}</div>}
      </div>
    </form>
  );
}

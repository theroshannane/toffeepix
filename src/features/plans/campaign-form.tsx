"use client";

import { useMutation } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { WaitNote } from "./wait-note";
import { api, problem } from "@/client/api";
import { Choice, Field, Problem, Spinner } from "@/components/ui";
import { QUALITY_LABEL } from "@/features/create/labels";
import { QUALITIES, type Quality } from "@/lib/models";
import { LANGUAGES } from "@/lib/languages";
import { BrandSelect } from "./brand-select";

const GOALS = ["Get more customers", "Launch something new", "Promote an offer", "Get people to book or visit", "Make the brand better known"];

export function CampaignForm() {
  const router = useRouter();
  const [form, setForm] = useState({ brief: "", website: "", objective: GOALS[0]!, audience: "", language: "English", brandId: "", quality: "standard" as Quality });
  const set = (change: Partial<typeof form>) => setForm({ ...form, ...change });
  const draft = useMutation({ mutationFn: () => api<{ id: string }>("/plans", { json: { kind: "campaign", ...form, brandId: form.brandId || null } }), onSuccess: ({ id }) => router.push(`/plans/${id}`) });
  const busy = draft.isPending || draft.isSuccess;
  const submit = (e: FormEvent) => { e.preventDefault(); if (!busy) draft.mutate(); };

  return (
    <form onSubmit={submit} className="card grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
      <Field label="What are you selling?" className="sm:col-span-2" hint="Include the facts you want in the adverts: price, size, offer, dates. We only use what you tell us.">{(ids) => <textarea {...ids} className="input" rows={4} required minLength={10} maxLength={4000} value={form.brief} onChange={(e) => set({ brief: e.target.value })} placeholder="Hand-poured soy candles, 40 hour burn, 799 rupees. Free delivery in Mumbai this month." />}</Field>
      <Field label="Website (optional)" hint="We read the page for facts.">{(ids) => <input {...ids} className="input" inputMode="url" maxLength={300} value={form.website} onChange={(e) => set({ website: e.target.value })} placeholder="yourshop.com" />}</Field>
      <Field label="Who is it for? (optional)">{(ids) => <input {...ids} className="input" maxLength={400} value={form.audience} onChange={(e) => set({ audience: e.target.value })} placeholder="People buying gifts" />}</Field>
      <Field label="Goal">{(ids) => <select {...ids} className="input" value={form.objective} onChange={(e) => set({ objective: e.target.value })}>{GOALS.map((g) => <option key={g}>{g}</option>)}</select>}</Field>
      <Field label="Language">{(ids) => <select {...ids} className="input" value={form.language} onChange={(e) => set({ language: e.target.value })}>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select>}</Field>
      <Choice<Quality> label="Picture and video quality" value={form.quality} onChange={(quality) => set({ quality })} options={QUALITIES.map((q) => ({ value: q, label: QUALITY_LABEL[q] }))} />
      <div className="self-end"><BrandSelect value={form.brandId} onChange={(brandId) => set({ brandId })} /></div>
      {draft.isError && <div className="sm:col-span-2"><Problem>{problem(draft.error)}</Problem></div>}
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button type="submit" disabled={busy || form.brief.trim().length < 10} className="btn btn-violet">{busy ? <><Spinner label="Planning" />Planning your campaign</> : <>Plan the campaign<ArrowRight size={18} /></>}</button>
        {draft.isPending ? <WaitNote doing="Writing your campaign" className="text-sm text-muted" /> : <p role="status" className="text-sm text-muted">Planning is free. You approve the price before anything is made.</p>}
      </div>
    </form>
  );
}

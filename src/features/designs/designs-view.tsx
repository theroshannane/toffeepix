"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, problem, type DesignCard, type Job } from "@/client/api";
import { useBrands, useDesigns, useLooks, usePlans, useProducts } from "@/client/hooks";
import { Choice, Field, Problem, Spinner } from "@/components/ui";
import { LANGUAGES } from "@/lib/languages";
import { FORMAT_IDS, FORMATS, type FormatId } from "@/lib/design";
import { PageCanvas } from "./page-canvas";

const COUNTS = ["1", "3", "6", "10", "20"];
const PREVIEW = 40;

function Shapes({ value, onChange }: { value: FormatId; onChange: (id: FormatId) => void }) {
  return (
    <fieldset className="sm:col-span-2">
      <legend className="mb-2 text-sm font-medium">Shape</legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">{FORMAT_IDS.map((id) => { const [w, h] = FORMATS[id].size; const k = PREVIEW / Math.max(w, h); return (
        <label key={id} className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-line px-2 pt-3 pb-2.5 text-center transition-colors hover:border-field has-checked:border-accent has-checked:bg-accent-wash has-focus-visible:outline-2 has-focus-visible:outline-accent">
          <input type="radio" name="format" className="peer sr-only" checked={value === id} onChange={() => onChange(id)} />
          <span className="grid h-10 place-items-center"><span className="rounded-[4px] border-[1.5px] border-white/25 peer-checked:border-accent" style={{ width: w * k, height: h * k }} /></span><span className="text-[12px] leading-tight font-medium">{FORMATS[id].name}</span>
        </label>); })}</div>
    </fieldset>
  );
}

const jobsFor = (card: DesignCard): Job[] => (card.picture && card.first ? [{ pageId: card.first.id, asset: { id: card.picture, kind: "image" } } as unknown as Job] : []);

function Card({ card }: { card: DesignCard }) {
  const [jobs] = useState(() => jobsFor(card));
  return (
    <Link href={`/designs/${card.id}`} className="group block break-inside-avoid pb-8">
      <span className="block overflow-hidden rounded-2xl border border-line transition-shadow duration-300 group-hover:shadow-lift">{card.first && <PageCanvas page={card.first} style={card.style} jobs={jobs} label="" />}</span>
      <span className="display mt-3 block truncate text-lg font-medium">{card.title}</span><span className="block text-sm text-muted">{card.count} {card.count === 1 ? "page" : "pages"}</span>
    </Link>
  );
}

export function DesignsView({ start }: { start: { words: string; plan: string; product: string } }) {
  const router = useRouter();
  const client = useQueryClient();
  const { data, isPending, isError, error, refetch } = useDesigns();
  const { data: brands } = useBrands();
  const { data: products } = useProducts();
  const { data: looks } = useLooks();
  const { data: plans } = usePlans();
  const campaigns = plans?.filter((p) => p.kind === "campaign") ?? [];
  const [form, setForm] = useState({ words: start.words, format: "portrait" as FormatId, count: "6", language: "English", brandId: "", productId: start.product, planId: start.plan, lookId: "" });
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));
  const make = useMutation({
    mutationFn: (empty: boolean) => api<{ id: string }>("/designs", { json: { words: form.words, format: form.format, count: Number(form.count), language: form.language, brandId: form.brandId || null, productId: form.productId || null, planId: form.planId || null, lookId: form.lookId || null, empty } }),
    onSuccess: ({ id }) => { void client.invalidateQueries({ queryKey: ["designs"] }); router.push(`/designs/${id}`); },
  });
  const busy = make.isPending || make.isSuccess;
  const picker = (label: string, key: "brandId" | "productId" | "planId" | "lookId", options: { id: string; name: string }[] | undefined, none: string) => options && options.length > 0 && <Field label={label}>{(ids) => <select {...ids} className="input" value={form[key]} onChange={(e) => set({ [key]: e.target.value })}><option value="">{none}</option>{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>}</Field>;
  const pages = form.format === "slide" ? "slides" : form.format === "poster" ? "pages" : "posts";
  return (
    <>
      <div className="mb-14 grid items-start gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
        <div className="lg:pt-6"><h1 className="caps text-[34px] sm:text-[46px]">Posts you can still change.</h1><p className="mt-3 max-w-sm text-muted">Say what they are about. You get a whole set, written and laid out in your colours. Every word and picture stays editable.</p></div>
        <form className="card grid gap-5 p-5 sm:grid-cols-2 sm:p-6" onSubmit={(e) => { e.preventDefault(); if (!busy) make.mutate(false); }}>
          <Field label="What are they about?" className="sm:col-span-2" hint="Put in any price, date or fact you want on them.">{(ids) => <textarea {...ids} className="input" rows={3} required minLength={6} maxLength={4000} value={form.words} onChange={(e) => set({ words: e.target.value })} placeholder="Our Diwali candle box: six scents, 1,499 rupees, order by 2 November" />}</Field>
          <Shapes value={form.format} onChange={(format) => set({ format })} />
          <Choice label={`How many ${pages}`} value={form.count} onChange={(count) => set({ count })} options={COUNTS.map((n) => ({ value: n, label: n }))} />
          <Field label="Language">{(ids) => <select {...ids} className="input" value={form.language} onChange={(e) => set({ language: e.target.value })}>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select>}</Field>
          {picker("Brand", "brandId", brands, "No brand")}{picker("Campaign", "planId", campaigns.map((c) => ({ id: c.id, name: c.title })), "No campaign")}{picker("Product", "productId", products, "No product")}{picker("Look", "lookId", looks, "No look")}
          {make.isError && <div className="sm:col-span-2"><Problem>{problem(make.error)}</Problem></div>}
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2"><button type="submit" disabled={busy || form.words.trim().length < 6} className="btn btn-primary">{busy ? <><Spinner label="Writing" />Writing and laying out</> : <>Write them<ArrowRight size={18} /></>}</button><button type="button" disabled={busy} onClick={() => make.mutate(true)} className="btn btn-quiet">Start with one blank page</button><span className="ml-auto text-[13px] text-muted">Free until you make pictures</span></div>
        </form>
      </div>
      {isError ? <Problem onRetry={() => void refetch()}>{problem(error)}</Problem>
        : isPending ? <div className="grid grid-cols-2 gap-6 lg:grid-cols-4" aria-busy="true" aria-label="Loading">{[0, 1, 2, 3].map((i) => <div key={i} className="developing aspect-[4/5] rounded-2xl" />)}</div>
        : data.length > 0 && <section aria-labelledby="designs"><h2 id="designs" className="mb-5 text-2xl">Your designs</h2><div className="columns-2 gap-6 lg:columns-4">{data.map((card) => <Card key={`${card.id}${card.updatedAt}`} card={card} />)}</div></section>}
    </>
  );
}

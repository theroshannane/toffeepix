"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, LayoutTemplate, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, problem, type Job, type ProductDetail } from "@/client/api";
import { refreshWork, useMe, useProduct } from "@/client/hooks";
import { Choice, Empty, Field, Problem, Spinner, Ticket, useSay } from "@/components/ui";
import { QUALITY_LABEL } from "@/features/create/labels";
import { ReferencePicker } from "@/features/create/reference-picker";
import { ContactSheet, SheetSkeleton } from "@/features/gallery/contact-sheet";
import { framesFromJobs } from "@/features/gallery/frames";
import { QUALITIES, type Quality } from "@/lib/models";
import { SCENES } from "@/lib/products";
import { NotEnoughCredits } from "@/features/account/not-enough-credits";

interface Price { total: number; balance: number; enough: boolean; count: number }

export function ProductPage({ id }: { id: string }) {
  const { data, isError, error } = useProduct(id);
  if (isError) return <Problem>{problem(error)}</Problem>;
  if (!data) return <SheetSkeleton />;
  return <Loaded key={data.id} product={data} />;
}

function Details({ product }: { product: ProductDetail }) {
  const client = useQueryClient();
  const router = useRouter();
  const say = useSay();
  const [name, setName] = useState(product.name);
  const [facts, setFacts] = useState(product.facts);
  const refresh = () => { for (const key of ["products", "product"]) void client.invalidateQueries({ queryKey: [key] }); };
  const save = useMutation({ mutationFn: (change: Partial<ProductDetail>) => api(`/products/${product.id}`, { method: "PUT", json: { name, facts, references: product.references, ...change } }), onSuccess: () => { refresh(); say("Saved"); }, onError: (e) => say(problem(e), "bad") });
  const remove = useMutation({ mutationFn: () => api(`/products/${product.id}`, { method: "DELETE" }), onSuccess: () => { refresh(); router.push("/products"); }, onError: (e) => say(problem(e), "bad") });
  const changed = name.trim() !== product.name || facts.trim() !== product.facts;
  return (
    <div className="flex flex-col gap-4">
      <div><p className="mb-1.5 text-sm font-medium">Photos of it</p><ReferencePicker ids={product.references} max={4} onChange={(references) => save.mutate({ references })} hint="Up to four photos of the real thing, from different sides." /></div>
      <Field label="Name">{(ids) => <input {...ids} className="input" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <Field label="True facts" hint="Only what you write here is said about it. Nothing is made up.">{(ids) => <textarea {...ids} className="input" rows={4} maxLength={2000} value={facts} onChange={(e) => setFacts(e.target.value)} placeholder="Stoneware, 300 ml, matt black glaze, dishwasher safe" />}</Field>
      <div className="flex flex-wrap items-center gap-2">
        {changed && <button type="button" onClick={() => save.mutate({})} disabled={!name.trim() || save.isPending} className="btn btn-primary btn-small">Save</button>}
        {product.references[0] && <Link href={`/objects?ref=${product.references[0]}`} className="btn btn-quiet btn-small -ml-3"><Box size={17} />Make it 3D</Link>}
        <Link href={`/designs?product=${product.id}`} className="btn btn-quiet btn-small -ml-3"><LayoutTemplate size={17} />Make posts about it</Link>
        <button type="button" onClick={() => remove.mutate()} disabled={remove.isPending} className="btn btn-danger btn-small"><Trash2 size={16} />Delete</button>
      </div>
    </div>
  );
}

function Loaded({ product }: { product: ProductDetail }) {
  const client = useQueryClient();
  const say = useSay();
  const { data: me } = useMe();
  const [scenes, setScenes] = useState<string[]>(["plain", "home", "above"]);
  const [own, setOwn] = useState("");
  const [extra, setExtra] = useState("");
  const [quality, setQuality] = useState<Quality>("standard");
  const attempt = useRef<string | null>(null);
  const change = <T,>(set: (v: T) => void) => (v: T) => { attempt.current = null; set(v); };
  const ask = { scenes, own: own.trim(), extra: extra.trim(), quality };
  const canPrice = product.references.length > 0 && (scenes.length > 0 || own.trim().length > 2);
  const price = useQuery({ queryKey: ["shots-price", product.id, scenes.length, own.trim().length > 2, quality, product.references.length, me?.balance], queryFn: () => api<Price>(`/products/${product.id}/price`, { json: ask }), enabled: canPrice, placeholderData: keepPreviousData });
  const make = useMutation({
    mutationFn: () => { attempt.current ??= crypto.randomUUID(); return api<Job[]>(`/products/${product.id}/shots`, { json: { ...ask, idempotencyKey: attempt.current } }); },
    onSuccess: (jobs) => { attempt.current = null; say(`Making ${jobs.length} ${jobs.length === 1 ? "picture" : "pictures"}`); refreshWork(client); void client.invalidateQueries({ queryKey: ["product", product.id] }); },
  });
  const toggle = (id: string) => change(setScenes)(scenes.includes(id) ? scenes.filter((s) => s !== id) : [...scenes, id]);
  const frames = framesFromJobs(product.jobs);
  const cost = price.data;

  return (
    <>
      <h1 className="mb-8 text-[30px] sm:text-[38px]">{product.name}</h1>
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[400px_minmax(0,1fr)] lg:gap-10">
        <div className="flex flex-col gap-8">
          <Details product={product} />
          <form className="card flex flex-col gap-4 p-5" onSubmit={(e) => { e.preventDefault(); if (cost?.enough) make.mutate(); }}>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Photograph it</legend>
              <div className="grid grid-cols-2 gap-2">
                {SCENES.map((s) => (
                  <label key={s.id} className="flex cursor-pointer flex-col rounded-2xl border border-line px-3.5 py-2.5 transition-colors hover:border-field has-checked:border-accent has-checked:bg-accent-wash has-focus-visible:outline-2 has-focus-visible:outline-accent">
                    <input type="checkbox" className="sr-only" checked={scenes.includes(s.id)} onChange={() => toggle(s.id)} /><span className="text-sm font-medium">{s.name}</span><span className="text-[12px] text-muted">{s.note}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label="Or somewhere of your own">{(ids) => <input {...ids} className="input" maxLength={500} value={own} onChange={(e) => change(setOwn)(e.target.value)} placeholder="On a train table, rain on the window" />}</Field>
            <details><summary className="w-fit py-1 text-sm font-medium text-muted hover:text-ink">More options</summary><div className="mt-3 flex flex-col gap-4"><Field label="Same for every picture">{(ids) => <input {...ids} className="input" maxLength={500} value={extra} onChange={(e) => change(setExtra)(e.target.value)} placeholder="Muted greens, soft morning light" />}</Field><Choice<Quality> label="Quality" value={quality} onChange={change(setQuality)} options={QUALITIES.map((q) => ({ value: q, label: QUALITY_LABEL[q] }))} /></div></details>
            {product.references.length === 0 ? <p className="rounded-2xl bg-paper px-4 py-3 text-sm text-soft">Add a photo of the product first.</p> : <Ticket credits={canPrice ? (cost?.total ?? null) : 0} label={`${cost?.count ?? scenes.length} ${(cost?.count ?? scenes.length) === 1 ? "picture" : "pictures"}`} note={!cost ? "One moment" : cost.enough ? `Leaves you ${cost.balance - cost.total} of ${cost.balance}` : `You have ${cost.balance}`} />}
            {(price.isError || make.isError) && <Problem>{problem(make.error ?? price.error)}</Problem>}
            {cost && !cost.enough && canPrice ? <NotEnoughCredits need={cost.total} have={cost.balance} /> : <button type="submit" disabled={!canPrice || !cost?.enough || make.isPending} className="btn btn-primary min-h-[50px] text-base">{make.isPending && <Spinner label="Starting" />}Make the pictures</button>}
            <p className="text-center text-[13px] text-muted">Check every picture against the real thing before you publish it.</p>
          </form>
        </div>
        <section aria-label="Pictures of this product">{frames.length === 0 ? <Empty title="Its photo shoot goes here">Choose a few scenes on the left.</Empty> : <ContactSheet frames={frames} />}</section>
      </div>
    </>
  );
}

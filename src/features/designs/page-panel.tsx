"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { api, problem, type DesignDetail } from "@/client/api";
import { isActive, refreshWork, useMe } from "@/client/hooks";
import { Field, Problem, Spinner, useSay } from "@/components/ui";
import { inCredits } from "@/features/gallery/frames";
import { copyOf, FORMAT_IDS, FORMATS, type Copy, type FormatId, type Page, type Style } from "@/lib/design";
import { LAYOUT_IDS, LAYOUTS, rearrange, type LayoutId } from "@/lib/layouts";
import { PaintPicker } from "./layer-panel";
import { PageCanvas } from "./page-canvas";

interface Props { design: DesignDetail; page: Page; style: Style; save: () => Promise<void>; onPage: (edit: (p: Page) => Page, group?: string) => void; onEvery: (edit: (p: Page) => Page) => void; onAdd: (pages: Page[]) => void }
interface Price { total: number; balance: number; enough: boolean; count: number }

export function usePictures(designId: string, pageIds: string[], save: () => Promise<void>) {
  const client = useQueryClient();
  const say = useSay();
  const { data: me } = useMe();
  const attempt = useRef<string | null>(null);
  const key = pageIds.join();
  const price = useQuery({ queryKey: ["design-price", designId, key, me?.balance], queryFn: () => api<Price>(`/designs/${designId}/pictures/price`, { json: { pageIds } }), enabled: pageIds.length > 0, retry: false });
  const make = useMutation({
    mutationFn: async () => { await save(); attempt.current ??= crypto.randomUUID(); return api(`/designs/${designId}/pictures`, { json: { pageIds, idempotencyKey: attempt.current } }); },
    onSuccess: () => { refreshWork(client); void client.invalidateQueries({ queryKey: ["design", designId] }); }, onSettled: () => { attempt.current = null; }, onError: (e) => say(problem(e), "bad"),
  });
  return { price: price.data, make };
}

/** The same words and picture, arranged in other ways. */
function Layouts({ page, style, jobs, onPick }: { page: Page; style: Style; jobs: DesignDetail["jobs"]; onPick: (id: LayoutId) => void }) {
  const options = useMemo(() => LAYOUT_IDS.map((id) => ({ id, look: rearrange(page, style, { layout: id }) })), [page, style]);
  const [w, h] = FORMATS[page.format].size;
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Layout</legend>
      <div className={`grid gap-2.5 ${w / h > 1.2 ? "grid-cols-2" : "grid-cols-4"}`}>{options.map(({ id, look }) => (
        <button key={id} type="button" onClick={() => onPick(id)} aria-pressed={page.layout === id} aria-label={LAYOUTS[id].name} title={LAYOUTS[id].name} className="overflow-hidden rounded-lg ring-1 ring-black/10 transition-shadow hover:shadow-lift aria-pressed:ring-3 aria-pressed:ring-accent"><PageCanvas page={look} style={style} jobs={jobs} label="" /></button>
      ))}</div>
    </fieldset>
  );
}

function Picture({ design, page, save, onPage }: Pick<Props, "design" | "page" | "save" | "onPage">) {
  const { price, make } = usePictures(design.id, page.picturePrompt.trim().length >= 3 ? [page.id] : [], save);
  const running = design.jobs.some((j) => j.pageId === page.id && isActive(j));
  return (
    <div>
      <Field label="What the picture shows">{(ids) => <textarea {...ids} className="input" rows={4} maxLength={2000} value={page.picturePrompt} onChange={(e) => onPage((p) => ({ ...p, picturePrompt: e.target.value }), `prompt:${page.id}`)} placeholder="A candle on a stone shelf, morning light, plenty of empty wall above it" />}</Field>
      <button type="button" onClick={() => make.mutate()} disabled={!price?.enough || make.isPending || running} className="btn btn-plain btn-small mt-2">{running || make.isPending ? <Spinner label="Making it" /> : null}{running ? "Making it" : `Make a new picture${price ? `, ${inCredits(price.total)}` : ""}`}</button>
      {price && !price.enough && <p className="mt-1.5 text-[13px] text-muted">You have {inCredits(price.balance)}.</p>}
    </div>
  );
}

function Wordings({ design, page, style, save, onPage, onAdd }: Omit<Props, "onEvery">) {
  const [ask, setAsk] = useState("");
  const write = useMutation({ mutationFn: async () => { await save(); return api<Copy[]>(`/designs/${design.id}/rewrite`, { json: { pageId: page.id, ask, count: 3 } }); } });
  const version = (copy: Copy) => rearrange(page, style, { copy });
  const add = () => onAdd((write.data ?? []).map((copy, i) => ({ ...version(copy), id: crypto.randomUUID().slice(0, 8), name: `${page.name}, version ${i + 2}`.slice(0, 80) })));
  return (
    <div>
      <Field label="Say it another way" hint="Leave empty for three different openings.">{(ids) => <input {...ids} className="input" maxLength={500} value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="Shorter, and mention free delivery" />}</Field>
      <button type="button" onClick={() => write.mutate()} disabled={write.isPending || !copyOf(page).headline} className="btn btn-plain btn-small mt-2">{write.isPending ? <Spinner label="Writing" /> : <Sparkles size={16} className="text-violet" />}Suggest three</button>
      {write.isError && <div className="mt-2"><Problem>{problem(write.error)}</Problem></div>}
      {write.data && <><ul className="mt-3 flex flex-col gap-1.5">{write.data.map((copy, i) => <li key={i}><button type="button" onClick={() => onPage(() => version(copy))} className="w-full rounded-2xl border border-line px-3.5 py-2.5 text-left transition-colors hover:border-accent hover:bg-accent-wash"><span className="block text-sm font-medium">{copy.headline || copy.body}</span>{copy.headline && copy.body && <span className="block text-[13px] text-muted">{copy.body}</span>}</button></li>)}</ul><button type="button" onClick={add} className="btn btn-quiet btn-small mt-1 -ml-2">Add all three as new pages</button></>}
    </div>
  );
}

export function PagePanel({ design, page, style, save, onPage, onEvery, onAdd }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <Layouts page={page} style={style} jobs={design.jobs} onPick={(layout) => onPage((p) => rearrange(p, style, { layout }))} />
      <div>
        <Field label="Shape">{(ids) => <select {...ids} className="input" value={page.format} onChange={(e) => onPage((p) => rearrange(p, style, { format: e.target.value as FormatId }))}>{FORMAT_IDS.map((id) => <option key={id} value={id}>{FORMATS[id].name}, {FORMATS[id].size.join(" × ")}</option>)}</select>}</Field>
        <button type="button" onClick={() => onEvery((p) => rearrange(p, style, { format: page.format }))} className="btn btn-quiet btn-small mt-1 -ml-2">Use this shape on every page</button>
      </div>
      <PaintPicker label="Background" value={page.background} style={style} onChange={(background) => onPage((p) => ({ ...p, background }), `bg:${page.id}`)} />
      <Wordings key={page.id} design={design} page={page} style={style} save={save} onPage={onPage} onAdd={onAdd} />
      <Picture design={design} page={page} save={save} onPage={onPage} />
    </div>
  );
}

"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Circle, Copy, Download, ImagePlus, Plus, Square, Trash2, Type, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, problem, type DesignDetail } from "@/client/api";
import { isActive, useDesign } from "@/client/hooks";
import { useEdits } from "@/client/use-edits";
import { Choice, Problem, Spinner, useSay } from "@/components/ui";
import { inCredits } from "@/features/gallery/frames";
import { FORMATS, MAX_LAYERS, MAX_PAGES, NO_COPY, pictureOf, type DesignSet, type Layer, type Page, type Style } from "@/lib/design";
import { newPage, rearrange } from "@/lib/layouts";
import { Board } from "./board";
import { ExportMenu } from "./export-menu";
import { LayerPanel } from "./layer-panel";
import { PageCanvas } from "./page-canvas";
import { PagePanel, usePictures } from "./page-panel";
import { pictureId } from "./pictures";
import { StylePanel } from "./style-panel";
import { NotEnoughCredits } from "@/features/account/not-enough-credits";

const newId = () => crypto.randomUUID().slice(0, 8);

export function DesignPage({ id }: { id: string }) {
  const { data, isError, error } = useDesign(id);
  if (isError) return <Problem>{problem(error)}</Problem>;
  if (!data) return <div className="developing h-[70dvh] rounded-[26px]" aria-busy="true" aria-label="Loading" />;
  return <Editor key={data.id} design={data} />;
}

/** Pages still waiting for a picture, with one button to make them all. */
function Waiting({ design, pages, save }: { design: DesignDetail; pages: Page[]; save: () => Promise<void> }) {
  const ids = pages.map((p) => p.id);
  const { price, make } = usePictures(design.id, ids, save);
  const running = design.jobs.filter(isActive).length;
  if (running > 0) return <p className="mb-4 flex items-center gap-3 rounded-2xl bg-accent-wash px-5 py-3.5 text-sm font-medium text-accent-deep"><Spinner label="Working" />Making {running} {running === 1 ? "picture" : "pictures"}. They drop into place as they finish.</p>;
  if (ids.length === 0) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl bg-accent-wash px-5 py-3.5">
      <p className="min-w-0 flex-1 text-sm"><span className="font-medium text-accent-deep">{ids.length === 1 ? "One page has" : `${ids.length} pages have`} no picture yet.</span> Get the words right first if you like.</p>
      {price && !price.enough ? <NotEnoughCredits need={price.total} have={price.balance} hint={false} className="btn btn-primary btn-small" /> : <button type="button" onClick={() => make.mutate()} disabled={!price || make.isPending} className="btn btn-primary btn-small">{make.isPending && <Spinner label="Starting" />}Make {ids.length === 1 ? "it" : `all ${ids.length}`}{price ? `, ${inCredits(price.total)}` : ""}</button>}
    </div>
  );
}

function Title({ design }: { design: DesignDetail }) {
  const client = useQueryClient();
  const say = useSay();
  const save = useMutation({ mutationFn: (title: string) => api(`/designs/${design.id}`, { method: "PUT", json: { title } }), onSuccess: () => { for (const key of ["designs", "design"]) void client.invalidateQueries({ queryKey: [key] }); }, onError: (e) => say(problem(e), "bad") });
  return <h1 className="min-w-0 flex-1 text-[26px] sm:text-[32px]"><input aria-label="Name of this design" defaultValue={design.title} maxLength={80} onBlur={(e) => { const t = e.target.value.trim(); if (t && t !== design.title) save.mutate(t); }} className="-mx-2 w-full rounded-xl bg-transparent px-2 py-1 hover:bg-paper focus:bg-surface" /></h1>;
}

function Editor({ design }: { design: DesignDetail }) {
  const client = useQueryClient();
  const router = useRouter();
  const say = useSay();
  const { value: set, change, undo, canUndo, isSaved, save } = useEdits<DesignSet>(`/designs/${design.id}`, design.content);
  const [pageId, setPageId] = useState(set.pages[0]?.id ?? "");
  const [picked, setPicked] = useState<string | null>(null);
  const [tab, setTab] = useState<"page" | "style">("page");
  const [exporting, setExporting] = useState(false);
  const [asking, setAsking] = useState(false);
  const writing = useRef<HTMLTextAreaElement>(null);
  const page = set.pages.find((p) => p.id === pageId) ?? set.pages[0];
  const index = page ? set.pages.indexOf(page) : 0;
  const layer = page?.layers.find((l) => l.id === picked) ?? null;

  const editPage = useCallback((edit: (p: Page) => Page, group?: string) => change((s) => ({ ...s, pages: s.pages.map((p) => (p.id === pageId ? edit(p) : p)) }), group), [change, pageId]);
  const editLayer = useCallback((id: string, next: Partial<Layer>, group?: string) => editPage((p) => ({ ...p, layers: p.layers.map((l) => (l.id === id ? ({ ...l, ...next } as Layer) : l)) }), group), [editPage]);
  const removeLayer = useCallback((id: string) => { editPage((p) => ({ ...p, layers: p.layers.filter((l) => l.id !== id) })); setPicked(null); }, [editPage]);
  const editStyle = (next: Partial<Style>, group?: string) => change((s) => { const style = { ...s.style, ...next }; return { ...s, style, pages: next.logoId !== undefined && (next.logoId === null) !== (s.style.logoId === null) ? s.pages.map((p) => rearrange(p, style, {})) : s.pages }; }, group);
  const addPages = (made: Page[], after = index) => { const room = MAX_PAGES - set.pages.length; if (room < 1) return say(`A design holds up to ${MAX_PAGES} pages`, "bad"); const fresh = made.slice(0, room); change((s) => ({ ...s, pages: [...s.pages.slice(0, after + 1), ...fresh, ...s.pages.slice(after + 1)] })); setPageId(fresh[0]!.id); setPicked(null); };
  const addLayer = (made: Layer) => { if (page && page.layers.length >= MAX_LAYERS) return say(`A page holds up to ${MAX_LAYERS} things`, "bad"); editPage((p) => ({ ...p, layers: [...p.layers, made] })); setPicked(made.id); };
  const movePage = (by: 1 | -1) => change((s) => { const pages = [...s.pages]; const to = index + by; if (to < 0 || to >= pages.length) return s; [pages[index], pages[to]] = [pages[to]!, pages[index]!]; return { ...s, pages }; });
  const removePage = () => { const next = set.pages[index + 1] ?? set.pages[index - 1]; change((s) => ({ ...s, pages: s.pages.filter((p) => p.id !== pageId) })); if (next) setPageId(next.id); setPicked(null); };
  const moveLayer = (by: 1 | -1) => editPage((p) => { const layers = [...p.layers]; const i = layers.findIndex((l) => l.id === picked); const to = i + by; if (i < 0 || to < 0 || to >= layers.length) return p; [layers[i], layers[to]] = [layers[to]!, layers[i]!]; return { ...p, layers }; });
  const pick = useCallback((id: string | null) => setPicked(id), []);
  const write = useCallback(() => { setTimeout(() => { writing.current?.focus(); writing.current?.select(); }, 60); }, []);
  const remove = useMutation({ mutationFn: () => api(`/designs/${design.id}`, { method: "DELETE" }), onSuccess: () => { void client.invalidateQueries({ queryKey: ["designs"] }); router.push("/designs"); }, onError: (e) => say(problem(e), "bad") });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      if (e.key === "Escape") setPicked(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo]);

  const bare = useMemo(() => set.pages.filter((p) => { const spot = pictureOf(p); return spot && p.picturePrompt.trim().length >= 3 && !pictureId(p, spot, set.style, design.jobs); }), [set, design.jobs]);

  if (!page) return <div className="grid place-items-center py-24"><button type="button" className="btn btn-primary" onClick={() => { const made = newPage("portrait", set.style, "split", { ...NO_COPY, headline: "Your headline" }, "Page 1"); change((s) => ({ ...s, pages: [made] })); setPageId(made.id); }}><Plus size={18} />Add a page</button></div>;
  const [w, h] = FORMATS[page.format].size;
  const unit = Math.min(w, h) / 1080;
  const middle = (lw: number, lh: number) => ({ x: Math.round((w - lw) / 2), y: Math.round((h - lh) / 2), w: Math.round(lw), h: Math.round(lh) });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Title design={design} />
        <span className="hidden text-[13px] text-muted sm:inline" aria-live="polite">{isSaved ? "Saved" : "Saving"}</span>
        <button type="button" onClick={undo} disabled={!canUndo} aria-label="Undo" className="btn btn-quiet btn-icon"><Undo2 size={19} /></button>
        {asking ? <span className="flex items-center gap-1 text-sm">Delete?<button type="button" onClick={() => remove.mutate()} disabled={remove.isPending} className="btn btn-danger btn-small">Delete</button><button type="button" onClick={() => setAsking(false)} className="btn btn-quiet btn-small">Keep</button></span> : <button type="button" onClick={() => setAsking(true)} aria-label="Delete this design" className="btn btn-danger btn-icon"><Trash2 size={18} /></button>}
        <button type="button" onClick={() => setExporting(true)} className="btn btn-primary"><Download size={18} />Download</button>
      </div>
      <Waiting design={design} pages={bare} save={save} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="lg:sticky lg:top-[76px]">
          <div className="light-table rounded-[26px] p-4 sm:p-6">
            <div className="mx-auto mb-4 flex w-fit items-center gap-1 rounded-full border bg-surface p-1 shadow-rest">
              <button type="button" onClick={() => { addLayer({ kind: "text", id: newId(), text: "Your words", font: "display", size: Math.round(64 * unit), weight: 600, color: "ink", align: "left", valign: "top", leading: 1.15, ...middle(560 * unit, 90 * unit) }); write(); }} className="btn btn-quiet btn-small"><Type size={16} />Words</button>
              <button type="button" onClick={() => addLayer({ kind: "picture", id: newId(), assetId: null, fit: "cover", radius: Math.round(24 * unit), focusX: 0.5, focusY: 0.5, ...middle(480 * unit, 480 * unit) })} className="btn btn-quiet btn-small"><ImagePlus size={16} />Picture</button>
              <button type="button" onClick={() => addLayer({ kind: "shape", id: newId(), shape: "box", color: "accent", radius: 0, ...middle(400 * unit, 260 * unit) })} aria-label="Add a box" className="btn btn-quiet btn-icon"><Square size={16} /></button>
              <button type="button" onClick={() => addLayer({ kind: "shape", id: newId(), shape: "circle", color: "accent", radius: 0, ...middle(320 * unit, 320 * unit) })} aria-label="Add a circle" className="btn btn-quiet btn-icon"><Circle size={16} /></button>
            </div>
            <div className="mx-auto" style={{ maxWidth: `min(100%, calc((100dvh - 390px) * ${(w / h).toFixed(4)}))`, minWidth: "min(100%, 260px)" }}>
              <Board page={page} style={set.style} jobs={design.jobs} picked={picked} onPick={pick} onChange={editLayer} onRemove={removeLayer} onWrite={write} />
            </div>
            <div className="mt-4 flex items-center justify-center gap-1 text-sm"><button type="button" onClick={() => movePage(-1)} disabled={index === 0} aria-label="Move this page earlier" className="btn btn-quiet btn-icon"><ArrowLeft size={17} /></button><span className="nums px-1 text-muted">{index + 1} of {set.pages.length}</span><button type="button" onClick={() => movePage(1)} disabled={index === set.pages.length - 1} aria-label="Move this page later" className="btn btn-quiet btn-icon"><ArrowRight size={17} /></button><button type="button" onClick={() => addPages([{ ...page, id: newId(), name: `${page.name}, copy`.slice(0, 80), layers: page.layers.map((l) => ({ ...l, id: newId() })) }])} className="btn btn-quiet btn-small"><Copy size={16} />Copy page</button><button type="button" onClick={removePage} disabled={set.pages.length === 1} className="btn btn-danger btn-small"><Trash2 size={16} />Remove</button></div>
          </div>
          <ol className="mt-4 flex gap-3 overflow-x-auto p-1.5" aria-label="Pages">
            {set.pages.map((p, i) => { const [pw, ph] = FORMATS[p.format].size; return <li key={p.id} className="shrink-0" style={{ width: Math.round(Math.min(150, 96 * Math.max(0.75, pw / ph))) }}><button type="button" onClick={() => { setPageId(p.id); setPicked(null); }} aria-current={p.id === page.id} className="block w-full overflow-hidden rounded-xl ring-1 ring-black/10 transition-shadow hover:shadow-lift aria-[current=true]:ring-3 aria-[current=true]:ring-accent"><PageCanvas page={p} style={set.style} jobs={design.jobs} label={`Page ${i + 1}: ${p.name}`} /></button><p className="mt-1.5 truncate text-[12px] text-muted"><span className="nums font-medium text-ink">{i + 1}</span> {p.name}</p></li>; })}
            <li className="shrink-0"><button type="button" onClick={() => addPages([newPage(page.format, set.style, "split", { ...NO_COPY, headline: "Your headline" }, `Page ${set.pages.length + 1}`)], set.pages.length - 1)} aria-label="Add a page" className="grid h-full min-h-24 w-20 place-items-center rounded-xl border border-dashed border-field text-muted hover:bg-paper"><Plus size={20} /></button></li>
          </ol>
        </div>
        <aside className="card flex flex-col gap-5 p-5" aria-label="Tools">
          {layer ? <><div className="flex items-baseline justify-between gap-3"><h2 className="text-lg">{layer.kind === "text" ? "Words" : layer.kind === "picture" ? "Picture" : "Shape"}</h2><button type="button" onClick={() => setPicked(null)} className="text-sm font-medium text-accent-deep underline-offset-4 hover:underline">Done</button></div>
            <LayerPanel key={layer.id} layer={layer} style={set.style} shownId={layer.kind === "picture" ? pictureId(page, layer, set.style, design.jobs) : null} onChange={(next, group) => editLayer(layer.id, next, group)} onMove={moveLayer} onCopy={() => addLayer({ ...layer, id: newId(), role: undefined, x: layer.x + 30, y: layer.y + 30 })} onRemove={() => removeLayer(layer.id)} writing={writing} /></>
            : <><Choice<"page" | "style"> label="Tools" hideLabel value={tab} onChange={setTab} options={[{ value: "page", label: "This page" }, { value: "style", label: "Colours and type" }]} />
              {tab === "page" ? <PagePanel design={design} page={page} style={set.style} save={save} onPage={editPage} onEvery={(edit) => change((s) => ({ ...s, pages: s.pages.map(edit) }))} onAdd={addPages} /> : <StylePanel style={set.style} onChange={editStyle} />}</>}
        </aside>
      </div>
      {exporting && <ExportMenu design={design} content={set} page={page} onClose={() => setExporting(false)} />}
    </>
  );
}

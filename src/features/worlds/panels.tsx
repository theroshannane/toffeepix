"use client";

import { ArrowDown, ArrowUp, Camera, Copy, Move3d, Rotate3d, Scale3d, Trash2 } from "lucide-react";
import { useState } from "react";
import { fileUrl } from "@/client/api";
import { useAssets } from "@/client/hooks";
import { Choice, Field } from "@/components/ui";
import { colorOf, GROUNDS, hourName, MAX_THINGS, MAX_VIEWS, SHAPES, SHELVES, WEATHERS, type Ground, type Shape, type Thing, type Vec3, type View, type Weather } from "@/lib/world";
import type { Mode, WorldHandle } from "./world-stage";
import type { WorldEdits } from "./use-world";

export const newId = (): string => crypto.randomUUID().slice(0, 8);
const clock = (hour: number) => `${String(Math.floor(hour) % 24).padStart(2, "0")}:${String(Math.round((hour % 1) * 60)).padStart(2, "0")}`;

interface Base { edits: WorldEdits; stage: () => WorldHandle | null }

/* ---------- Adding things ---------- */

export function AddPanel({ edits, stage, onPick }: Base & { onPick: (id: string) => void }) {
  const { data: objects } = useAssets("&kind=model");
  const isFull = edits.world.things.length >= MAX_THINGS;
  const add = (thing: Omit<Thing, "id" | "at" | "turn">) => { const made: Thing = { ...thing, id: newId(), at: stage()?.inFront() ?? [0, 0, 0], turn: 0 }; edits.change((w) => ({ ...w, things: [...w.things, made] })); onPick(made.id); };
  const addShape = (shape: Shape) => add({ name: SHAPES[shape].name, shape, size: [1, 1, 1], color: colorOf(shape) });
  return (
    <div className="flex flex-col gap-5">
      {SHELVES.map((shelf) => (
        <div key={shelf.name}><h3 className="mb-2 text-sm text-muted">{shelf.name}</h3><div className="flex flex-wrap gap-1.5">{shelf.shapes.map((s) => <button key={s} type="button" disabled={isFull} onClick={() => addShape(s)} className="flex items-center gap-2 rounded-full border border-line py-1.5 pr-3.5 pl-2 text-[13px] font-medium hover:border-field hover:bg-paper disabled:opacity-50"><span className="size-4 rounded-full" style={{ background: colorOf(s) }} aria-hidden="true" />{SHAPES[s].name}</button>)}</div></div>
      ))}
      {objects && objects.length > 0 && <div><h3 className="mb-2 text-sm text-muted">Your 3D objects</h3><div className="grid grid-cols-4 gap-2">{objects.slice(0, 16).map((o) => <button key={o.id} type="button" disabled={isFull} onClick={() => add({ name: o.title.slice(0, 60), shape: "object", assetId: o.id, size: [1, 1, 1], color: "#8fa3c4" })} aria-label={`Add ${o.title}`} className="aspect-square overflow-hidden rounded-xl bg-paper text-[11px]">{o.hasPoster
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={fileUrl(o.id, 320)} alt="" className="size-full object-cover" /> : <span className="line-clamp-3 p-1.5">{o.title}</span>}</button>)}</div></div>}
      {isFull && <p className="text-sm text-muted">This place is full. It holds {MAX_THINGS} things.</p>}
    </div>
  );
}

/* ---------- The thing chosen ---------- */

const MODES: { value: Mode; label: string; icon: typeof Move3d }[] = [{ value: "translate", label: "Move", icon: Move3d }, { value: "rotate", label: "Turn", icon: Rotate3d }, { value: "scale", label: "Size", icon: Scale3d }];

export function ThingPanel({ edits, thing, mode, onMode, onPick }: { edits: WorldEdits; thing: Thing; mode: Mode; onMode: (m: Mode) => void; onPick: (id: string | null) => void }) {
  const set = (change: Partial<Thing>) => edits.changeThing(thing.id, change);
  const axis = (key: "at" | "size", i: 0 | 1 | 2, value: number) => { const next = [...thing[key]] as Vec3; next[i] = key === "size" ? Math.max(0.02, value) : value; set({ [key]: next }); };
  const number = (label: string, value: number, step: number, onChange: (v: number) => void) => <label className="block min-w-0 text-[12px] text-muted">{label}<input type="number" step={step} value={Math.round(value * 100) / 100} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) onChange(v); }} className="input nums mt-1 min-h-9 px-2 py-1 text-sm text-ink" /></label>;
  const copy = () => { const made = { ...thing, id: newId(), at: [thing.at[0] + 1, thing.at[1], thing.at[2] + 1] as Vec3 }; edits.change((w) => ({ ...w, things: [...w.things, made] })); onPick(made.id); };
  const remove = () => { edits.change((w) => ({ ...w, things: w.things.filter((t) => t.id !== thing.id) })); onPick(null); };
  return (
    <div className="flex flex-col gap-4">
      <Choice<Mode> label="Handles" hideLabel value={mode} onChange={onMode} options={MODES.map(({ value, label, icon: Icon }) => ({ value, label: <><Icon size={16} />{label}</> }))} />
      <div className="flex items-end gap-2">
        <Field label="Name" className="min-w-0 flex-1">{(ids) => <input {...ids} key={thing.id} className="input" maxLength={60} defaultValue={thing.name} onBlur={(e) => { if (e.target.value.trim() && e.target.value !== thing.name) set({ name: e.target.value.trim() }); }} />}</Field>
        {thing.shape !== "object" && <label className="relative size-[46px] shrink-0 overflow-hidden rounded-xl border border-field" style={{ background: thing.color }}><span className="sr-only">Colour</span><input type="color" value={thing.color} onChange={(e) => set({ color: e.target.value })} className="absolute inset-0 size-full cursor-pointer opacity-0" /></label>}
      </div>
      <div className="grid grid-cols-4 gap-2">{number("Across", thing.at[0], 0.25, (v) => axis("at", 0, v))}{number("Up", thing.at[1], 0.25, (v) => axis("at", 1, v))}{number("Deep", thing.at[2], 0.25, (v) => axis("at", 2, v))}{number("Turn", thing.turn, 15, (turn) => set({ turn }))}</div>
      <div className="grid grid-cols-4 gap-2">{number("Wide", thing.size[0], 0.1, (v) => axis("size", 0, v))}{number("High", thing.size[1], 0.1, (v) => axis("size", 1, v))}{number("Deep", thing.size[2], 0.1, (v) => axis("size", 2, v))}{number("All", thing.size[0], 0.1, (v) => { const k = Math.max(0.02, v) / thing.size[0]; set({ size: thing.size.map((s) => s * k) as Vec3 }); })}</div>
      <div className="flex gap-1"><button type="button" onClick={copy} className="btn btn-quiet btn-small -ml-2"><Copy size={16} />Copy</button><button type="button" onClick={remove} className="btn btn-danger btn-small"><Trash2 size={16} />Remove</button></div>
    </div>
  );
}

export function ThingList({ edits, picked, onPick }: { edits: WorldEdits; picked: string | null; onPick: (id: string) => void }) {
  const { things } = edits.world;
  if (things.length === 0) return null;
  return (
    <details className="border-t border-line pt-4"><summary className="w-fit text-sm font-medium text-muted hover:text-ink">Everything here ({things.length})</summary>
      <ul className="mt-2 flex max-h-64 flex-col overflow-y-auto">{things.map((t) => <li key={t.id}><button type="button" onClick={() => onPick(t.id)} aria-current={t.id === picked} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-paper aria-[current=true]:bg-accent-wash aria-[current=true]:text-accent-deep"><span className="size-3 shrink-0 rounded-full" style={{ background: t.color }} aria-hidden="true" /><span className="truncate">{t.name}</span></button></li>)}</ul>
    </details>
  );
}

/* ---------- The sky and the ground ---------- */

export function PlacePanel({ edits }: { edits: WorldEdits }) {
  const { world, change } = edits;
  const [about, setAbout] = useState(world.about);
  return (
    <div className="flex flex-col gap-5">
      <div>
        <label htmlFor="hour" className="mb-2 flex items-baseline justify-between text-sm font-medium">Time of day<span className="nums font-normal text-muted">{clock(world.hour)}, {hourName(world.hour)}</span></label>
        <input id="hour" type="range" min={0} max={24} step={0.25} value={world.hour} onChange={(e) => { const hour = Number(e.target.value); change((w) => ({ ...w, hour }), "hour"); }} className="hours h-9 w-full cursor-pointer appearance-none rounded-full" />
      </div>
      <Choice<Weather> label="Weather" value={world.weather} onChange={(weather) => change((w) => ({ ...w, weather }))} options={(Object.keys(WEATHERS) as Weather[]).map((v) => ({ value: v, label: WEATHERS[v] }))} />
      <Field label="Ground">{(ids) => <select {...ids} className="input" value={world.ground} onChange={(e) => change((w) => ({ ...w, ground: e.target.value as Ground }))}>{(Object.keys(GROUNDS) as Ground[]).map((g) => <option key={g} value={g}>{GROUNDS[g]}</option>)}</select>}</Field>
      <Field label="What this place is" hint="Used when it is turned into a photograph or film.">{(ids) => <textarea {...ids} className="input" rows={4} maxLength={1500} value={about} onChange={(e) => setAbout(e.target.value)} onBlur={() => { if (about !== world.about) change((w) => ({ ...w, about })); }} placeholder="An old stone courtyard in Rajasthan, worn pink sandstone, one neem tree" />}</Field>
    </div>
  );
}

/* ---------- Camera views ---------- */

export function ViewsPanel({ edits, stage }: Base) {
  const { views } = edits.world;
  const put = (next: View[]) => edits.change((w) => ({ ...w, views: next }));
  const save = () => { const look = stage()?.look(); if (look) put([...views, { id: newId(), name: `View ${views.length + 1}`, ...look }]); };
  const swap = (i: number, j: number) => { const next = [...views]; [next[i], next[j]] = [next[j]!, next[i]!]; put(next); };
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">Look around, then save what you see. A film moves through your views in this order.</p>
      <button type="button" onClick={save} disabled={views.length >= MAX_VIEWS} className="btn btn-plain"><Camera size={18} />Save this view</button>
      <ol className="flex flex-col gap-1">{views.map((v, i) => (
        <li key={v.id} className="flex items-center gap-1 rounded-xl border border-line py-1 pr-1 pl-3">
          <span className="nums text-[13px] text-muted">{i + 1}</span>
          <input aria-label={`Name of view ${i + 1}`} defaultValue={v.name} maxLength={60} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== v.name) put(views.map((x) => (x.id === v.id ? { ...x, name } : x))); }} className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1 text-sm hover:bg-paper" />
          <button type="button" onClick={() => stage()?.goTo(v)} className="btn btn-quiet btn-small px-2.5">Go</button>
          <button type="button" disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label={`Move ${v.name} earlier`} className="grid size-8 place-items-center rounded-full hover:bg-paper disabled:opacity-30"><ArrowUp size={15} /></button>
          <button type="button" disabled={i === views.length - 1} onClick={() => swap(i, i + 1)} aria-label={`Move ${v.name} later`} className="grid size-8 place-items-center rounded-full hover:bg-paper disabled:opacity-30"><ArrowDown size={15} /></button>
          <button type="button" onClick={() => put(views.filter((x) => x.id !== v.id))} aria-label={`Delete ${v.name}`} className="grid size-8 place-items-center rounded-full text-red-deep hover:bg-red-wash"><Trash2 size={15} /></button>
        </li>
      ))}</ol>
    </div>
  );
}

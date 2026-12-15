"use client";

import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Copy, Trash2 } from "lucide-react";
import type { Ref } from "react";
import { Choice, Field } from "@/components/ui";
import { ReferencePicker } from "@/features/create/reference-picker";
import { colorFor, type Layer, type Paint, type PictureLayer, type Style, type TextLayer } from "@/lib/design";

const PAINTS: { id: Paint; name: string }[] = [{ id: "ink", name: "Words" }, { id: "paper", name: "Background" }, { id: "accent", name: "Main" }, { id: "soft", name: "Pale" }, { id: "on-accent", name: "Reads on main" }, { id: "white", name: "White" }, { id: "black", name: "Black" }];

export function PaintPicker({ label, value, style, onChange }: { label: string; value: Paint; style: Style; onChange: (p: Paint) => void }) {
  const custom = value.startsWith("#");
  // Two jobs can share a colour. One dot is enough, unless it is the one in use.
  const shown = PAINTS.filter((p, i) => p.id === value || !PAINTS.slice(0, i).some((q) => colorFor(q.id, style) === colorFor(p.id, style)));
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {shown.map((p) => <button key={p.id} type="button" onClick={() => onChange(p.id)} aria-pressed={value === p.id} aria-label={p.name} title={p.name} className="size-9 rounded-full ring-1 ring-black/15 aria-pressed:ring-3 aria-pressed:ring-accent" style={{ background: colorFor(p.id, style) }} />)}
        <label className={`relative grid size-9 place-items-center overflow-hidden rounded-full text-[11px] ring-1 ring-black/15 ${custom ? "ring-3 ring-accent" : ""}`} style={{ background: custom ? value : "conic-gradient(#e5484d,#f5a524,#46a758,#0091ff,#8e4ec6,#e5484d)" }} title="Any colour"><span className="sr-only">Any colour</span><input type="color" value={custom ? value : "#2563eb"} onChange={(e) => onChange(e.target.value as Paint)} className="absolute inset-0 size-full cursor-pointer opacity-0" /></label>
      </div>
    </fieldset>
  );
}

interface Props { layer: Layer; style: Style; shownId: string | null; onChange: (change: Partial<Layer>, group?: string) => void; onMove: (by: 1 | -1) => void; onCopy: () => void; onRemove: () => void; writing: Ref<HTMLTextAreaElement> }

function Range({ label, value, min, max, step, show, onChange }: { label: string; value: number; min: number; max: number; step: number; show: string; onChange: (n: number) => void }) {
  return <label className="block text-sm font-medium"><span className="mb-1 flex justify-between">{label}<span className="nums font-normal text-muted">{show}</span></span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-accent" /></label>;
}

function Words({ layer, style, onChange, writing }: Pick<Props, "style" | "onChange" | "writing"> & { layer: TextLayer }) {
  return (
    <>
      <Field label="Words">{(ids) => <textarea {...ids} ref={writing} className="input" rows={4} maxLength={1500} value={layer.text} onChange={(e) => onChange({ text: e.target.value }, `text:${layer.id}`)} />}</Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Typeface">{(ids) => <select {...ids} className="input" value={layer.font} onChange={(e) => onChange({ font: e.target.value as TextLayer["font"] })}><option value="display">Heading</option><option value="body">Text</option></select>}</Field>
        <Field label="Weight">{(ids) => <select {...ids} className="input" value={layer.weight} onChange={(e) => onChange({ weight: Number(e.target.value) })}><option value={400}>Regular</option><option value={600}>Bold</option></select>}</Field>
      </div>
      <Range label="Size" value={layer.size} min={12} max={320} step={1} show={`${Math.round(layer.size)}`} onChange={(size) => onChange({ size }, `size:${layer.id}`)} />
      <Range label="Space between lines" value={layer.leading} min={0.85} max={2} step={0.05} show={layer.leading.toFixed(2)} onChange={(leading) => onChange({ leading }, `leading:${layer.id}`)} />
      <Choice<TextLayer["align"]> label="Line up" value={layer.align} onChange={(align) => onChange({ align })} options={[{ value: "left", label: <AlignLeft size={17} aria-label="Left" /> }, { value: "center", label: <AlignCenter size={17} aria-label="Middle" /> }, { value: "right", label: <AlignRight size={17} aria-label="Right" /> }]} />
      <PaintPicker label="Colour" value={layer.color} style={style} onChange={(color) => onChange({ color }, `color:${layer.id}`)} />
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" className="size-[18px] accent-accent" checked={layer.caps ?? false} onChange={(e) => onChange({ caps: e.target.checked })} />Capitals</label>
        <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" className="size-[18px] accent-accent" checked={layer.fill !== undefined} onChange={(e) => onChange(e.target.checked ? { fill: "accent", pad: 24, radius: 16 } : { fill: undefined, pad: 0 })} />Plate behind</label>
      </div>
      {layer.fill !== undefined && <PaintPicker label="Plate colour" value={layer.fill} style={style} onChange={(fill) => onChange({ fill }, `fill:${layer.id}`)} />}
    </>
  );
}

function PictureFields({ layer, shownId, onChange }: Pick<Props, "shownId" | "onChange"> & { layer: PictureLayer }) {
  return (
    <>
      <div><p className="mb-1.5 text-sm font-medium">{layer.role === "logo" ? "Logo" : "Picture"}</p><ReferencePicker ids={shownId ? [shownId] : []} max={1} onChange={(ids) => onChange({ assetId: ids[0] ?? null })} hint="Any picture from your library." /></div>
      <Choice<PictureLayer["fit"]> label="Fit" value={layer.fit} onChange={(fit) => onChange({ fit })} options={[{ value: "cover", label: "Fill" }, { value: "contain", label: "Show all" }]} />
      <Range label="Left to right" value={layer.focusX} min={0} max={1} step={0.01} show={`${Math.round(layer.focusX * 100)}%`} onChange={(focusX) => onChange({ focusX }, `fx:${layer.id}`)} />
      <Range label="Top to bottom" value={layer.focusY} min={0} max={1} step={0.01} show={`${Math.round(layer.focusY * 100)}%`} onChange={(focusY) => onChange({ focusY }, `fy:${layer.id}`)} />
      <Range label="Round corners" value={Math.min(layer.radius, 400)} min={0} max={400} step={2} show={`${layer.radius}`} onChange={(radius) => onChange({ radius }, `radius:${layer.id}`)} />
    </>
  );
}

export function LayerPanel({ layer, style, shownId, onChange, onMove, onCopy, onRemove, writing }: Props) {
  return (
    <div className="flex flex-col gap-5">
      {layer.kind === "text" && <Words layer={layer} style={style} onChange={onChange} writing={writing} />}
      {layer.kind === "picture" && <PictureFields layer={layer} shownId={shownId} onChange={onChange} />}
      {layer.kind === "shape" && <><PaintPicker label="Colour" value={layer.color} style={style} onChange={(color) => onChange({ color }, `color:${layer.id}`)} />{layer.shape === "box" && <Range label="Round corners" value={Math.min(layer.radius, 400)} min={0} max={400} step={2} show={`${layer.radius}`} onChange={(radius) => onChange({ radius }, `radius:${layer.id}`)} />}</>}
      <Range label="See-through" value={layer.opacity ?? 1} min={0.05} max={1} step={0.05} show={`${Math.round((layer.opacity ?? 1) * 100)}%`} onChange={(opacity) => onChange({ opacity }, `opacity:${layer.id}`)} />
      <Range label="Turn" value={layer.turn ?? 0} min={-45} max={45} step={1} show={`${layer.turn ?? 0}°`} onChange={(turn) => onChange({ turn }, `turn:${layer.id}`)} />
      <div className="flex flex-wrap items-center gap-1 border-t border-line pt-4">
        <button type="button" onClick={() => onMove(1)} className="btn btn-quiet btn-small"><ArrowUp size={16} />Forward</button>
        <button type="button" onClick={() => onMove(-1)} className="btn btn-quiet btn-small"><ArrowDown size={16} />Back</button>
        <button type="button" onClick={onCopy} className="btn btn-quiet btn-small"><Copy size={16} />Copy</button>
        <button type="button" onClick={onRemove} className="btn btn-danger btn-small"><Trash2 size={16} />Remove</button>
      </div>
    </div>
  );
}

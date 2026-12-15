"use client";

import Link from "next/link";
import { useBrands } from "@/client/hooks";
import { ReferencePicker } from "@/features/create/reference-picker";
import { FONT_IDS, FONTS, PALETTES, paletteFrom, SWATCHES, type FontId, type Style } from "@/lib/design";
import { FAMILY } from "./fonts";

/** Colours and typefaces for every page at once. */
export function StylePanel({ style, onChange }: { style: Style; onChange: (change: Partial<Style>, group?: string) => void }) {
  const { data: brands } = useBrands();
  const choices = [...(brands ?? []).flatMap((b) => { const colors = paletteFrom(b.colors); return colors ? [{ name: b.name, colors, brand: b }] : []; }), ...PALETTES.map((p) => ({ ...p, brand: null }))];
  return (
    <div className="flex flex-col gap-6">
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium">Colours</legend>
        <div className="grid grid-cols-2 gap-2">{choices.map((p) => (
          <button key={`${p.brand?.id ?? ""}${p.name}`} type="button" aria-pressed={JSON.stringify(p.colors) === JSON.stringify(style.colors)} onClick={() => onChange({ colors: p.colors, ...(p.brand ? { logoId: p.brand.logoId, ...(p.brand.fonts in FONTS ? { fonts: p.brand.fonts as FontId } : {}) } : {}) })} className="overflow-hidden rounded-2xl border border-line text-left transition-colors hover:border-field aria-pressed:border-accent aria-pressed:ring-1 aria-pressed:ring-accent">
            <span className="flex h-9" aria-hidden="true">{SWATCHES.map((s) => <span key={s.id} className="flex-1" style={{ background: p.colors[s.id] }} />)}</span><span className="block truncate px-3 py-1.5 text-[13px] font-medium">{p.name}</span>
          </button>
        ))}</div>
        <div className="mt-3 grid grid-cols-4 gap-2">{SWATCHES.map((s) => <label key={s.id} className="text-[12px] text-muted"><span className="relative mb-1 block h-10 overflow-hidden rounded-xl ring-1 ring-black/15" style={{ background: style.colors[s.id] }}><input type="color" value={style.colors[s.id]} onChange={(e) => onChange({ colors: { ...style.colors, [s.id]: e.target.value } }, `color:${s.id}`)} className="absolute inset-0 size-full cursor-pointer opacity-0" /></span>{s.name}</label>)}</div>
        {brands?.length === 0 && <p className="mt-3 text-[13px] text-muted"><Link href="/settings" className="font-medium text-accent-deep underline-offset-4 hover:underline">Save your brand</Link> and its colours, logo and typefaces appear here.</p>}
      </fieldset>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium">Typefaces</legend>
        <div className="flex flex-col gap-1.5">{FONT_IDS.map((id) => (
          <label key={id} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line px-4 py-2.5 transition-colors hover:border-field has-checked:border-accent has-checked:bg-accent-wash has-focus-visible:outline-2 has-focus-visible:outline-accent">
            <input type="radio" name="fonts" className="sr-only" checked={style.fonts === id} onChange={() => onChange({ fonts: id })} />
            <span className="w-14 shrink-0 text-[26px] leading-none" style={{ fontFamily: FAMILY[id].display, fontWeight: 600 }} aria-hidden="true">Ag</span><span className="min-w-0"><span className="block text-sm font-medium">{FONTS[id].name}</span><span className="block truncate text-[12px] text-muted">{FONTS[id].note}</span></span>
          </label>
        ))}</div>
      </fieldset>
      <div><p className="mb-1.5 text-sm font-medium">Logo</p><ReferencePicker ids={style.logoId ? [style.logoId] : []} max={1} onChange={(ids) => onChange({ logoId: ids[0] ?? null })} hint="A PNG with a clear background works best. It is drawn small, in a corner." /></div>
    </div>
  );
}

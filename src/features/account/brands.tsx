"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { api, problem, type Brand } from "@/client/api";
import { useBrands } from "@/client/hooks";
import { Dialog, Field, Problem } from "@/components/ui";
import { ReferencePicker } from "@/features/create/reference-picker";
import { FONT_IDS, FONTS } from "@/lib/design";

const BLANK: Omit<Brand, "id"> = { name: "", website: "", description: "", tone: "", audience: "", visualStyle: "", colors: [], fonts: "", logoId: null, rules: "" };

export function Brands() {
  const { data } = useBrands();
  const [editing, setEditing] = useState<Brand | "new" | null>(null);
  return (
    <section aria-labelledby="brands" className="mb-12">
      <div className="mb-4 flex items-center justify-between gap-4"><h2 id="brands" className="text-2xl">Brands</h2><button type="button" className="btn btn-plain btn-small" onClick={() => setEditing("new")}><Plus size={17} />Add a brand</button></div>
      {data?.length === 0 && <p className="text-muted">Save your brand once, and Copilot and Marketing will match its look and voice.</p>}
      <ul className="grid gap-3 sm:grid-cols-2">{data?.map((b) => (
        <li key={b.id}><button type="button" onClick={() => setEditing(b)} className="card w-full p-5 text-left transition-shadow hover:shadow-lift">
          <span className="display block text-lg font-medium">{b.name}</span><span className="mt-1 block truncate text-sm text-muted">{b.description || "Add a description"}</span>
          {b.colors.length > 0 && <span aria-hidden="true" className="mt-3 flex gap-1.5">{b.colors.map((c) => <span key={c} className="size-6 rounded-full ring-1 ring-black/10" style={{ background: c }} />)}</span>}
        </button></li>
      ))}</ul>
      {editing && <BrandDialog brand={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

function BrandDialog({ brand, onClose }: { brand: Brand | null; onClose: () => void }) {
  const client = useQueryClient();
  const [form, setForm] = useState<Omit<Brand, "id">>(brand ? { ...brand } : BLANK);
  const [colors, setColors] = useState((brand?.colors ?? []).join(", "));
  const set = (change: Partial<typeof form>) => setForm({ ...form, ...change });
  const done = () => { void client.invalidateQueries({ queryKey: ["brands"] }); onClose(); };
  const json = { name: form.name, website: form.website, description: form.description, tone: form.tone, audience: form.audience, visualStyle: form.visualStyle, colors: colors.split(/[\s,]+/).filter(Boolean), fonts: form.fonts, logoId: form.logoId, rules: form.rules };
  const save = useMutation({ mutationFn: () => api(brand ? `/brands/${brand.id}` : "/brands", { method: brand ? "PUT" : "POST", json }), onSuccess: done });
  const remove = useMutation({ mutationFn: () => api(`/brands/${brand!.id}`, { method: "DELETE" }), onSuccess: done });
  const line = (key: "website" | "audience" | "tone" | "visualStyle", label: string, placeholder: string) => <Field label={label}>{(ids) => <input {...ids} className="input" maxLength={300} value={form[key]} placeholder={placeholder} onChange={(e) => set({ [key]: e.target.value })} />}</Field>;
  return (
    <Dialog open onClose={onClose} title={brand ? "Edit brand" : "Add a brand"}>
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="flex flex-col gap-4">
        <Field label="Name">{(ids) => <input {...ids} className="input" required maxLength={80} value={form.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
        <Field label="What it sells">{(ids) => <textarea {...ids} className="input" rows={3} maxLength={2000} value={form.description} onChange={(e) => set({ description: e.target.value })} />}</Field>
        {line("website", "Website", "yourshop.com")}{line("audience", "Customers", "People buying gifts")}{line("tone", "How it sounds", "Warm, plain, a little funny")}{line("visualStyle", "How it looks", "Daylight, linen, pale wood")}
        <Field label="Colours" hint="Codes with commas between, like #2563EB, #111827">{(ids) => <input {...ids} className="input" value={colors} onChange={(e) => setColors(e.target.value)} />}</Field>
        <Field label="Typefaces">{(ids) => <select {...ids} className="input" value={form.fonts} onChange={(e) => set({ fonts: e.target.value })}><option value="">No preference</option>{FONT_IDS.map((id) => <option key={id} value={id}>{FONTS[id].name}: {FONTS[id].note}</option>)}</select>}</Field>
        <div><p className="mb-1.5 text-sm font-medium">Logo</p><ReferencePicker ids={form.logoId ? [form.logoId] : []} max={1} onChange={(ids) => set({ logoId: ids[0] ?? null })} hint="A PNG with a clear background works best." /></div>
        <Field label="Always or never" hint="Followed when designs are written and laid out.">{(ids) => <textarea {...ids} className="input" rows={2} maxLength={1000} value={form.rules} onChange={(e) => set({ rules: e.target.value })} placeholder="Never use exclamation marks. Always say handmade, not handcrafted." />}</Field>
        {(save.isError || remove.isError) && <Problem>{problem(save.error ?? remove.error)}</Problem>}
        <div className="flex items-center gap-2"><button type="submit" disabled={!form.name.trim() || save.isPending} className="btn btn-primary">Save brand</button>{brand && <button type="button" onClick={() => remove.mutate()} disabled={remove.isPending} className="btn btn-danger">Delete brand</button>}</div>
      </form>
    </Dialog>
  );
}

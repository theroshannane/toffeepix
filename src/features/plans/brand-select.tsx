"use client";

import Link from "next/link";
import { useBrands } from "@/client/hooks";
import { Field } from "@/components/ui";

export function BrandSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { data } = useBrands();
  if (!data || data.length === 0) return <p className="text-sm text-muted">Want everything to match your brand? <Link href="/settings" className="font-medium text-accent-deep underline underline-offset-4">Save a brand first</Link></p>;
  return <Field label="Brand">{(ids) => <select {...ids} className="input" value={value} onChange={(e) => onChange(e.target.value)}><option value="">No brand</option>{data.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}</Field>;
}

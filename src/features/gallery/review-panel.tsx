"use client";

import { useMutation } from "@tanstack/react-query";
import { Gauge } from "lucide-react";
import { useState } from "react";
import { api, problem, type Asset } from "@/client/api";
import { useBrands } from "@/client/hooks";
import { Problem, Spinner } from "@/components/ui";
import { BEST, MARK_LABEL, type Mark, type Review } from "@/lib/review";

const tone = (score: number) => (score >= 4 ? "bg-green" : score === 3 ? "bg-[#d97706]" : "bg-[#dc2626]");

function Score({ mark }: { mark: Mark }) {
  return (
    <li className="py-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[14px] font-medium">{MARK_LABEL[mark.id]}</span>
        <span className="flex items-center gap-2"><span className="nums text-[13px] text-soft">{mark.score} of {BEST}</span>
          <span aria-hidden="true" className="flex gap-[3px]">{Array.from({ length: BEST }, (_, i) => <span key={i} className={`h-3.5 w-2 rounded-[3px] ${i < mark.score ? tone(mark.score) : "bg-[#e4e8ee]"}`} />)}</span>
        </span>
      </div>
      <p className="mt-0.5 text-[13px] text-soft">{mark.note}</p>
    </li>
  );
}

/** Separate scores for one file. Never one number for everything. */
export function ReviewPanel({ asset, onChecked }: { asset: Asset; onChecked: () => void }) {
  const { data: brands } = useBrands();
  const [brandId, setBrandId] = useState("");
  const [review, setReview] = useState<Review | null>(asset.review);
  const check = useMutation({ mutationFn: () => api<Review>(`/assets/${asset.id}/check`, { json: { brandId: brandId || null } }), onSuccess: (next) => { setReview(next); onChecked(); } });
  const canBrand = asset.kind !== "audio" && brands && brands.length > 0;
  return (
    <section aria-label="Quality check" className="rounded-2xl border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[15px]">Quality check</h3>
        <button type="button" onClick={() => check.mutate()} disabled={check.isPending} className="btn btn-plain btn-small">{check.isPending ? <Spinner label="Checking" /> : <Gauge size={16} />}{review ? "Check again" : "Check it"}</button>
      </div>
      {canBrand && <select aria-label="Check against a brand" className="input mt-3" value={brandId} onChange={(e) => setBrandId(e.target.value)}><option value="">No brand</option>{brands.map((b) => <option key={b.id} value={b.id}>Against {b.name}</option>)}</select>}
      {check.isError && <div className="mt-3"><Problem>{problem(check.error)}</Problem></div>}
      {review ? (
        <>
          <ul className="mt-2 divide-y divide-line">{review.marks.map((m) => <Score key={m.id} mark={m} />)}</ul>
          <p className="mt-2 text-[13px] text-muted">{review.isPartial ? "The AI check is not available right now. " : review.marks.some((m) => m.how === "judged") ? "Some of these are an AI's opinion. " : ""}Trust your own eyes first.</p>
        </>
      ) : !check.isPending && <p className="mt-1.5 text-[13px] text-muted">Free. A second look before you publish.</p>}
    </section>
  );
}

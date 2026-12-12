"use client";

import { useState } from "react";
import { Choice, Ticket } from "@/components/ui";
import { QUALITY_HINT, QUALITY_LABEL } from "@/features/create/labels";
import { QUALITIES, type Kind, type Quality } from "@/lib/models";
import { PLANS } from "@/lib/plans";
import { priceOf, SAMPLE_SECONDS } from "./price";

const dollars = (credits: number) => `$${((credits * PLANS.pro.usd) / PLANS.pro.credits).toFixed(2)}`;

export function PriceTry() {
  const [kind, setKind] = useState<Kind>("image");
  const [quality, setQuality] = useState<Quality>("standard");
  const [count, setCount] = useState("4");
  const price = priceOf(kind, quality);
  const total = price.credits * Number(count);
  return (
    <div className="card flex flex-col gap-5 p-6 sm:p-7">
      <Choice<Kind> label="What" value={kind} onChange={setKind} options={[{ value: "image", label: "Image" }, { value: "video", label: `${SAMPLE_SECONDS} second video` }]} />
      <Choice<Quality> label="Quality" value={quality} onChange={setQuality} options={QUALITIES.map((q) => ({ value: q, label: QUALITY_LABEL[q], title: QUALITY_HINT[q] }))} />
      <Choice label="How many" value={count} onChange={setCount} options={["1", "2", "4", "8"].map((n) => ({ value: n, label: n }))} />
      <Ticket credits={total} label={price.name} note={`About ${dollars(total)} on the Pro plan`} />
    </div>
  );
}

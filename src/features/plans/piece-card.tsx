"use client";

import { useState } from "react";
import type { Plan, PlanStep } from "@/client/api";
import { Field } from "@/components/ui";
import { ASPECT_LABEL, QUALITY_LABEL } from "@/features/create/labels";
import { frameNumber } from "@/features/gallery/frames";
import { ASPECTS, QUALITIES, SIZES, type Aspect, type Quality, VIDEO_SHAPES } from "@/lib/models";

interface Props { step: PlanStep; index: number; price: Plan["quote"]["steps"][number] | undefined; onChange: (step: PlanStep) => void; disabled: boolean }

export function PieceCard({ step, index, price, onChange, disabled }: Props) {
  const [prompt, setPrompt] = useState(step.prompt);
  const [w, h] = SIZES[step.aspect];
  const scale = 58 / Math.max(w, h);
  return (
    <li className={`card p-4 transition-opacity sm:p-5 ${step.include ? "" : "opacity-60"}`}>
      <div className="flex items-start gap-4">
        <span aria-hidden="true" className="hidden size-[62px] shrink-0 place-items-center sm:grid"><span className={`nums grid place-items-center rounded-md border-2 text-sm font-semibold ${step.kind === "video" ? "border-dashed border-violet text-violet-deep" : "border-white/20 text-muted"}`} style={{ width: w * scale, height: h * scale }}>{frameNumber(index)}</span></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px]">{step.title}</h3>
          <p className="mt-0.5 text-sm text-muted">{step.kind === "video" ? `Video, ${price?.durationSec || step.durationSec} seconds` : "Image"}, {ASPECT_LABEL[step.aspect].toLowerCase()}. {step.why}</p>
        </div>
        <p className="nums shrink-0 text-right"><span className="display block text-xl font-semibold">{price?.model ? price.credits : "-"}</span><span className="text-[12px] text-muted">{price?.credits === 1 ? "credit" : "credits"}</span></p>
      </div>
      <details className="mt-3">
        <summary className="w-fit py-1 text-sm font-medium text-accent-deep">Change this piece</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Description" className="sm:col-span-2">{(ids) => <textarea {...ids} className="input" rows={4} maxLength={4000} value={prompt} onChange={(e) => setPrompt(e.target.value)} onBlur={() => { const next = prompt.trim(); if (next.length >= 3 && next !== step.prompt) onChange({ ...step, prompt: next }); }} />}</Field>
          <Field label="Shape">{(ids) => <select {...ids} className="input" value={step.aspect} disabled={disabled} onChange={(e) => onChange({ ...step, aspect: e.target.value as Aspect })}>{(step.kind === "video" ? VIDEO_SHAPES : ASPECTS).map((a) => <option key={a} value={a}>{ASPECT_LABEL[a]}</option>)}</select>}</Field>
          <Field label="Quality" hint={price?.model ? `${price.model}. ${price.note}` : price?.note}>{(ids) => <select {...ids} className="input" value={step.quality} disabled={disabled} onChange={(e) => onChange({ ...step, quality: e.target.value as Quality })}>{QUALITIES.map((q) => <option key={q} value={q}>{QUALITY_LABEL[q]}</option>)}</select>}</Field>
        </div>
      </details>
      <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 py-1 text-sm font-medium"><input type="checkbox" checked={step.include} disabled={disabled} onChange={(e) => onChange({ ...step, include: e.target.checked })} className="size-[18px] accent-accent" />Make this piece<span className="sr-only">: {step.title}</span></label>
    </li>
  );
}

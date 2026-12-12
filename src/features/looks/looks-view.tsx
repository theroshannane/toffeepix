"use client";

import { Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { fileUrl, problem, type Look } from "@/client/api";
import { useLooks } from "@/client/hooks";
import { Empty, Problem } from "@/components/ui";
import { PageHead } from "@/features/shell/shell";
import { BLANK_LOOK, LookForm } from "./look-form";

function Swatch({ look }: { look: Look }) {
  const picture = look.references[0];
  return (
    <div className="relative aspect-[3/2] overflow-hidden rounded-[22px] bg-[#eef2f7]">
      {picture
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={fileUrl(picture, 640)} alt="" loading="lazy" className="size-full object-cover" />
        : <p className="display grid size-full place-items-center px-6 text-center text-xl text-muted">{look.name}</p>}
      {look.colors.length > 0 && <span className="absolute inset-x-3 bottom-3 flex h-9 overflow-hidden rounded-xl shadow-lift ring-2 ring-white">{look.colors.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</span>}
    </div>
  );
}

export function LooksView({ start }: { start: string | null }) {
  const { data, isPending, isError, error, refetch } = useLooks();
  const [open, setOpen] = useState<Look | "new" | null>(start ? "new" : null);
  const add = <button type="button" onClick={() => setOpen("new")} className="btn btn-primary"><Plus size={18} />New look</button>;
  return (
    <>
      <PageHead title="Looks" action={data && data.length > 0 ? add : undefined}>Save a way of lighting and colouring. Use it on anything.</PageHead>
      {isError ? <Problem onRetry={() => void refetch()}>{problem(error)}</Problem>
        : isPending ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">{[0, 1, 2].map((i) => <div key={i} className="developing aspect-[3/2] rounded-[22px]" />)}</div>
        : data.length === 0 ? <Empty title="No looks yet" action={add}>Pick a picture you like, and its light and colours can be used again.</Empty>
        : <ul className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">{data.map((look) => (
            <li key={look.id}>
              <Swatch look={look} />
              <div className="mt-3 flex items-start gap-2"><div className="min-w-0 flex-1"><h2 className="truncate text-lg">{look.name}</h2><p className="line-clamp-2 text-sm text-muted">{look.words}</p></div><button type="button" onClick={() => setOpen(look)} aria-label={`Edit ${look.name}`} className="btn btn-quiet btn-icon -mt-1"><Pencil size={18} /></button></div>
              <Link href={`/create?look=${look.id}`} className="btn btn-plain btn-small mt-3">Use this look</Link>
            </li>
          ))}</ul>}
      {open && <LookForm look={open === "new" ? null : open} start={{ ...BLANK_LOOK, references: start ? [start] : [] }} onClose={() => setOpen(null)} />}
    </>
  );
}

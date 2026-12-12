"use client";

import Link from "next/link";
import { usePlans } from "@/client/hooks";

const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function PlanList({ kind }: { kind: "copilot" | "campaign" }) {
  const { data } = usePlans();
  const mine = data?.filter((p) => p.kind === kind) ?? [];
  if (mine.length === 0) return null;
  return (
    <section className="mt-12" aria-labelledby="earlier">
      <h2 id="earlier" className="mb-3 text-xl">Earlier {kind === "campaign" ? "campaigns" : "plans"}</h2>
      <ul className="divide-y divide-line border-y border-line">
        {mine.map((p) => (
          <li key={p.id}><Link href={`/plans/${p.id}`} className="flex items-center gap-4 rounded-xl px-2 py-3.5 transition-colors hover:bg-paper">
            <span className="min-w-0 flex-1 truncate font-medium">{p.title}</span>
            <span className="nums hidden text-sm text-muted sm:inline">{p.pieces} {p.pieces === 1 ? "piece" : "pieces"}</span>
            <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-medium ${p.status === "approved" ? "bg-green-wash text-green-deep" : "bg-[#f1f4f8] text-[#475467]"}`}>{p.status === "approved" ? "Approved" : "Draft"}</span>
            <time dateTime={p.createdAt} className="nums w-14 text-right text-sm text-muted">{when(p.createdAt)}</time>
          </Link></li>
        ))}
      </ul>
    </section>
  );
}

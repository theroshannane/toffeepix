"use client";

import { useState } from "react";
import type { Usage } from "@/client/api";

const DAYS = 30;
const label = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });

/** The last 30 days, with days that had nothing filled in. */
export function fillDays(daily: Usage["daily"], today = new Date()): Usage["daily"] {
  return Array.from({ length: DAYS }, (_, i) => {
    const day = new Date(today.getTime() - (DAYS - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    return daily.find((d) => d.day === day) ?? { day, credits: 0, made: 0, failed: 0 };
  });
}

export function UsageChart({ daily }: { daily: Usage["daily"] }) {
  const [at, setAt] = useState<number | null>(null);
  const days = fillDays(daily);
  const max = Math.max(1, ...days.map((d) => d.credits));
  const seen = at === null ? null : days[at]!;
  return (
    <figure>
      <div className="relative h-44" onMouseLeave={() => setAt(null)}>
        <div aria-hidden="true" className="nums absolute inset-x-0 top-0 border-t border-dashed border-line text-[12px] text-muted"><span className="absolute -top-2.5 left-0 bg-surface pr-1.5">{max}</span></div>
        <div className="absolute inset-0 flex items-end border-b border-field pl-7">
          {days.map((d, i) => (
            <button key={d.day} type="button" onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} aria-label={`${label(d.day)}: ${d.credits} credits, ${d.made} made`} className="flex h-full min-w-0 flex-1 items-end px-px">
              <span className={`w-full rounded-t-[4px] transition-colors ${at === null || at === i ? "bg-accent" : "bg-accent/60"}`} style={{ height: d.credits === 0 ? 0 : `max(3px, ${(d.credits / max) * 100}%)` }} />
            </button>
          ))}
        </div>
        {seen && at !== null && <div role="status" className="nums pointer-events-none absolute -top-3 z-10 -translate-x-1/2 -translate-y-full rounded-xl bg-ink px-3 py-2 text-[13px] whitespace-nowrap text-canvas shadow-lift" style={{ left: `clamp(72px, ${((at + 0.5) / DAYS) * 100}%, calc(100% - 72px))` }}><strong>{seen.credits} credits</strong><br />{label(seen.day)}, {seen.made} made{seen.failed > 0 ? `, ${seen.failed} failed` : ""}</div>}
      </div>
      <div aria-hidden="true" className="nums mt-2 flex justify-between pl-7 text-[12px] text-muted"><span>{label(days[0]!.day)}</span><span>{label(days[DAYS / 2]!.day)}</span><span>Today</span></div>
      <details className="mt-3 text-sm"><summary className="w-fit text-muted hover:text-ink">Show as a table</summary>
        <table className="nums mt-2 w-full max-w-md text-left"><thead><tr className="text-muted"><th scope="col" className="py-1 font-medium">Day</th><th scope="col" className="font-medium">Credits</th><th scope="col" className="font-medium">Made</th><th scope="col" className="font-medium">Failed</th></tr></thead><tbody>{days.filter((d) => d.made + d.failed > 0).map((d) => <tr key={d.day} className="border-t border-line"><td className="py-1">{label(d.day)}</td><td>{d.credits}</td><td>{d.made}</td><td>{d.failed}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}

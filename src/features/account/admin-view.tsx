"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, problem, type TemplateCard } from "@/client/api";
import { Problem, useSay } from "@/components/ui";
import { SheetSkeleton } from "@/features/gallery/contact-sheet";
import { PageHead } from "@/features/shell/shell";

interface Report {
  days: number; people: number; newPeople: number; made: number; failed: number; active: number; oldestWaitingSec: number; creditsSpent: number; creditsUnspent: number; revenueInr: number; payments: number; costUsd: number; revenueUsd: number;
  grossProfitUsd: number; approved: number; profitPerApprovedUsd: number | null; storedMb: number; paying: { plan: string; n: number }[]; models: { id: string; made: number; failed: number; costUsd: number; medianSec: number | null; approved: number }[]; funnel: Record<string, number>;
}
const FUNNEL = [["plan_drafted", "Planned something"], ["job_created", "Started making"], ["job_completed", "Got a result"], ["file_approved", "Approved a result"], ["checkout_started", "Opened checkout"], ["payment_paid", "Paid"]] as const;

export function AdminView() {
  const q = useQuery({ queryKey: ["admin"], queryFn: () => api<Report>("/admin/report"), refetchInterval: 60_000 });
  if (q.isError) return <Problem onRetry={() => void q.refetch()}>{problem(q.error)}</Problem>;
  if (!q.data) return <SheetSkeleton />;
  const r = q.data;
  const ended = r.made + r.failed;
  const tiles: [string, string, string][] = [
    ["Profit per approved piece", r.profitPerApprovedUsd === null ? "None yet" : `$${r.profitPerApprovedUsd}`, `${r.approved} approved`],
    ["Money in", `₹${r.revenueInr.toLocaleString("en-IN")}`, `${r.payments} payments, about $${r.revenueUsd}`],
    ["Paid to AI providers", `$${r.costUsd}`, "Estimated from list prices"],
    ["Success rate", ended === 0 ? "None yet" : `${Math.round((r.made / ended) * 100)}%`, `${r.made} made, ${r.failed} failed`],
    ["People", String(r.people), `${r.newPeople} new`],
    ["Credits still owed", r.creditsUnspent.toLocaleString("en-US"), `${r.creditsSpent} spent`],
    ["In progress", String(r.active), r.oldestWaitingSec > 60 ? `Oldest waiting ${r.oldestWaitingSec} s` : "Nothing stuck"],
    ["Stored", `${r.storedMb} MB`, r.paying.map((p) => `${p.n} ${p.plan}`).join(", ") || "No paid plans yet"],
  ];
  return (
    <>
      <PageHead title="Numbers">The last {r.days} days.</PageHead>
      <dl className="nums mb-12 grid gap-px overflow-hidden rounded-[22px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">{tiles.map(([name, value, note]) => <div key={name} className="bg-surface p-5"><dt className="text-sm text-muted">{name}</dt><dd className="display mt-2 text-[28px] leading-none font-semibold">{value}</dd><dd className="mt-2 text-[13px] text-muted">{note}</dd></div>)}</dl>
      <div className="grid gap-10 lg:grid-cols-2">
        <section><h2 className="mb-3 text-xl">How far people get</h2><table className="nums w-full text-left text-[14px]"><thead><tr className="text-muted"><th scope="col" className="py-2 font-medium">Step</th><th scope="col" className="text-right font-medium">Workspaces</th></tr></thead><tbody>{FUNNEL.map(([key, label]) => <tr key={key} className="border-t border-line"><td className="py-2">{label}</td><td className="text-right">{r.funnel[key] ?? 0}</td></tr>)}</tbody></table></section>
        <section className="lg:col-span-2"><h2 className="mb-3 text-xl">Models</h2><div className="overflow-x-auto"><table className="nums w-full min-w-[560px] text-left text-[14px]"><thead><tr className="text-muted"><th scope="col" className="py-2 font-medium">Model</th><th scope="col" className="text-right font-medium">Made</th><th scope="col" className="text-right font-medium">Worked</th><th scope="col" className="text-right font-medium">Typical time</th><th scope="col" className="text-right font-medium">Approved</th><th scope="col" className="text-right font-medium">Cost</th></tr></thead><tbody>{r.models.map((m) => { const ended = m.made + m.failed; return <tr key={m.id} className="border-t border-line"><td className="py-2">{m.id}</td><td className="text-right">{m.made}</td><td className={`text-right ${ended > 0 && m.made / ended < 0.9 ? "text-red-deep" : ""}`}>{ended === 0 ? "-" : `${Math.round((m.made / ended) * 100)}%`}</td><td className="text-right">{m.medianSec === null ? "-" : `${m.medianSec} s`}</td><td className="text-right">{m.made === 0 ? "-" : `${Math.round((m.approved / m.made) * 100)}%`}</td><td className="text-right">${m.costUsd}</td></tr>; })}</tbody></table></div></section>
      </div>
      <TemplatesWaiting />
    </>
  );
}

/** Shared templates nobody else sees until they are looked at here. */
function TemplatesWaiting() {
  const say = useSay();
  const client = useQueryClient();
  const q = useQuery({ queryKey: ["admin-templates"], queryFn: () => api<TemplateCard[]>("/admin/templates") });
  const decide = useMutation({ mutationFn: ({ id, status }: { id: string; status: "live" | "refused" }) => api(`/admin/templates/${id}`, { json: { status } }), onSuccess: () => void client.invalidateQueries({ queryKey: ["admin-templates"] }), onError: (e) => say(problem(e), "bad") });
  const rows = q.data ?? [];
  return (
    <section aria-labelledby="waiting-templates" className="mt-12">
      <h2 id="waiting-templates" className="mb-3 text-xl">Templates to check <span className="nums text-base font-normal text-muted">{rows.length}</span></h2>
      {rows.length === 0 ? <p className="text-muted">Nothing waiting.</p> : (
        <ul className="grid gap-3">
          {rows.map((t) => (
            <li key={t.id} className="rounded-3xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{t.title}</span><span className="text-sm text-muted">{t.kind}, by {t.author}</span>{(t.reports ?? 0) > 0 && <span className="rounded-full bg-red-wash px-2 py-0.5 text-[12px] text-red-deep">{t.reports} reports</span>}
                <span className="ml-auto flex gap-2"><button type="button" className="btn btn-primary btn-small" onClick={() => decide.mutate({ id: t.id, status: "live" })}>Show it</button><button type="button" className="btn btn-quiet btn-small" onClick={() => decide.mutate({ id: t.id, status: "refused" })}>Refuse</button></span></div>
              {t.about && <p className="mt-1 text-sm text-soft">{t.about}</p>}
              <details className="mt-2 text-[13px]"><summary className="cursor-pointer text-muted">What is in it</summary><pre className="mt-2 max-h-64 overflow-auto rounded-2xl bg-paper p-3 whitespace-pre-wrap">{JSON.stringify(t.content, null, 2)}</pre></details>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

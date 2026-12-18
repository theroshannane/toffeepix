"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { problem } from "@/client/api";
import { refreshWork, useBilling, useMe, useUsage } from "@/client/hooks";
import { Problem, Spinner, useSay } from "@/components/ui";
import { SheetSkeleton } from "@/features/gallery/contact-sheet";
import { PageHead } from "@/features/shell/shell";
import { PACKS } from "@/lib/plans";
import { pay } from "./checkout";
import { PlanCards } from "./plan-cards";
import { UsageChart } from "./usage-chart";

const KIND: Record<string, string> = { trial: "Free credits", subscription: "Plan credits", purchased: "Bought credits", promotional: "Gift credits", adjustment: "Adjustment" };
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export function BillingView() {
  const client = useQueryClient();
  const say = useSay();
  const { data: me } = useMe();
  const billing = useBilling();
  const { data: usage } = useUsage();
  const buy = useMutation({
    mutationFn: (sku: string) => pay(sku, { name: me?.user.name ?? "", email: me?.user.email ?? "" }),
    onSuccess: (result) => { refreshWork(client); if (result === "paid") say("Paid. Your credits are ready."); if (result === "pending") say("Payment received. Credits arrive when it clears."); }, onError: (e) => say(problem(e), "bad"),
  });
  if (billing.isError) return <Problem onRetry={() => void billing.refetch()}>{problem(billing.error)}</Problem>;
  if (!billing.data || !me) return <SheetSkeleton />;
  const { data } = billing;
  const buyButton = (sku: string, label: string, look?: boolean | "light") => <button type="button" disabled={!data.isConnected || buy.isPending} onClick={() => buy.mutate(sku)} className={`btn w-full ${look === "light" ? "btn-light" : look ? "btn-plain" : "btn-primary"}`}>{buy.isPending && buy.variables === sku ? <Spinner label="Opening" /> : null}{label}</button>;

  return (
    <>
      <PageHead title="Credits and plan" />
      <section aria-label="Balance and usage" className="card mb-12 grid gap-8 p-6 sm:p-8 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div>
          <p className="nums"><span className="display text-[64px] leading-none font-semibold">{data.balance}</span><span className="ml-2 text-muted">credits</span></p>
          <ul className="nums mt-5 space-y-2 text-[14px]">{data.lots.map((lot, i) => <li key={i} className="flex justify-between gap-3 border-t border-line pt-2"><span>{KIND[lot.kind] ?? lot.kind}<span className="block text-[13px] text-muted">{lot.expiresAt ? `Until ${day(lot.expiresAt)}` : "No end date"}</span></span><strong className="font-semibold">{lot.remaining}</strong></li>)}</ul>
          <p className="mt-4 text-[13px] text-muted">{me.workspace.planName} plan{me.workspace.planEndsAt ? `, until ${day(me.workspace.planEndsAt)}` : ""}. {me.storage.usedMb} of {me.storage.totalMb} MB used.</p>
        </div>
        <div className="min-w-0">
          <h2 className="mb-6 text-lg">Credits used, last 30 days</h2>
          {usage && (usage.daily.length === 0 ? <p className="text-muted">Nothing used yet.</p> : <UsageChart daily={usage.daily} />)}
          {usage && usage.models.length > 0 && (
            <table className="nums mt-6 w-full text-left text-[14px]"><caption className="sr-only">Use by model</caption><thead><tr className="text-muted"><th scope="col" className="py-1.5 font-medium">Model</th><th scope="col" className="font-medium">Made</th><th scope="col" className="font-medium">Failed</th><th scope="col" className="text-right font-medium">Credits</th></tr></thead>
              <tbody>{usage.models.map((m) => <tr key={m.modelId} className="border-t border-line"><td className="py-1.5">{m.name}</td><td>{m.made}</td><td>{m.failed}</td><td className="text-right">{m.credits}</td></tr>)}</tbody></table>
          )}
          {usage && usage.approved > 0 && <p className="mt-3 text-sm text-muted">{usage.approved} approved, about {Math.round(usage.daily.reduce((s, d) => s + d.credits, 0) / usage.approved)} credits for each one you kept.</p>}
        </div>
      </section>

      <section aria-labelledby="plans" className="mb-12">
        <h2 id="plans" className="text-2xl">Plans</h2>
        <p className="mt-1 mb-5 text-muted">One payment, 30 days. It does not renew by itself. Payments are not refunded: <Link href="/refund-policy" className="underline underline-offset-4">refund policy</Link>.</p>
        {!data.isConnected && <p className="mb-5 rounded-2xl border border-warn-line bg-warn-wash px-4 py-3 text-sm text-warn">Payments are not switched on yet.</p>}
        <PlanCards current={me.workspace.plan} action={(id) => id === "free" ? <p className="flex min-h-[44px] items-center justify-center rounded-xl bg-black/25 text-sm text-soft">Included when you join</p> : buyButton(`plan-${id}`, me.workspace.plan === id ? "Buy again" : "Choose", "light")} />
      </section>

      <section aria-labelledby="packs" className="mb-12">
        <h2 id="packs" className="text-2xl">Just credits</h2>
        <p className="mt-1 mb-5 text-muted">Last one year.</p>
        <ul className="grid gap-3 sm:grid-cols-3">{PACKS.map((p) => <li key={p.id} className="card flex items-center justify-between gap-4 p-5"><p className="nums"><span className="display block text-2xl font-semibold">{p.credits.toLocaleString("en-US")}</span><span className="text-sm text-muted">₹{p.inr.toLocaleString("en-IN")}, about ${p.usd}</span></p><div>{buyButton(p.id, "Buy", true)}</div></li>)}</ul>
      </section>

      <section aria-labelledby="history">
        <h2 id="history" className="mb-4 text-2xl">History</h2>
        <div className="overflow-x-auto"><table className="nums w-full min-w-[520px] text-left text-[14px]"><thead><tr className="text-muted"><th scope="col" className="py-2 font-medium">Date</th><th scope="col" className="font-medium">What happened</th><th scope="col" className="text-right font-medium">Credits</th></tr></thead>
          <tbody>{data.history.map((h) => <tr key={h.id} className="border-t border-line"><td className="py-2 pr-4 whitespace-nowrap text-muted">{new Date(h.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</td><td className="pr-4">{h.note}</td><td className={`text-right font-medium ${h.amount > 0 ? "text-green-deep" : ""}`}>{h.amount > 0 ? `+${h.amount}` : h.amount === 0 ? "" : h.amount}</td></tr>)}</tbody></table></div>
      </section>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { PlanCards } from "@/features/account/plan-cards";
import { PriceTry } from "@/features/landing/price-try";
import { SiteFooter, SiteHeader } from "@/features/landing/site-header";
import { PLANS } from "@/lib/plans";
import { currentUser } from "@/server/current-user";
import { env } from "@/server/env";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/pricing");

const RULES = [
  { title: "The price first", text: "Every studio shows the credits before you press make. Change the quality or leave a piece out and the number changes with it." },
  { title: "Held, then charged", text: "Credits are set aside when something starts and only charged when it arrives. If a model fails, they come straight back." },
  { title: "No renewal surprises", text: "A plan is one payment for 30 days and does not renew by itself. Its credits last those 30 days; a credit pack lasts a year." },
];

export default async function PricingPage() {
  const isIn = (await currentUser()) !== null;
  const buy = isIn ? "/billing" : "/sign-up?next=%2Fbilling";
  return (
    <>
      <SiteHeader isIn={isIn} path="/pricing" />
      <main>
        <section className="mx-auto max-w-[1600px] px-3 pt-8 sm:px-5 sm:pt-12">
          <div className="grid items-center gap-10 rounded-[24px] border border-line bg-[radial-gradient(80%_120%_at_50%_-20%,rgb(255_178_31/16%),transparent_60%)] p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_460px]">
            <div>
              <h1 className="caps text-[clamp(2.4rem,1.3rem+3.6vw,4.6rem)]">Pay for what you make,<br /><span className="text-accent">nothing that fails</span></h1>
              <p className="mt-5 max-w-md text-lg text-soft">One credit is worth up to eight tenths of a cent of AI time. You start with {PLANS.free.credits} free, no card. Try the numbers here, or open any studio and see the real price there.</p>
              <div className="mt-7 flex flex-wrap gap-3"><Link href="/create" className="btn btn-primary min-h-[50px] px-6 text-base">Open a studio</Link><a href="#plans" className="btn btn-plain min-h-[50px] px-6 text-base">See the plans</a></div>
            </div>
            <PriceTry />
          </div>
        </section>
        <section id="plans" aria-labelledby="plans-title" className="mx-auto max-w-[1600px] scroll-mt-20 px-3 py-16 sm:px-5">
          <h2 id="plans-title" className="caps mb-5 text-[26px] sm:text-[34px]">All plans</h2>
          <PlanCards action={(id) => <Link href={id === "free" ? "/create" : buy} className="btn btn-light w-full">{id === "free" ? "Start making" : `Choose ${PLANS[id].name}`}</Link>} />
          <p className="mt-4 text-sm text-muted">Image and video counts use our standard models. Payment is taken in Indian rupees; dollar prices are a guide, and your bank sets the exact amount.</p>
        </section>
        <section aria-labelledby="rules" className="pb-8">
          <div className="mx-auto max-w-[1600px] px-3 sm:px-5">
            <h2 id="rules" className="caps text-[26px] sm:text-[34px]">How credits work</h2>
            <ol className="mt-5 grid gap-3 md:grid-cols-3">{RULES.map((r, i) => <li key={r.title} className="card p-6"><p className="caps nums text-[40px] text-accent">0{i + 1}</p><h3 className="mt-4 text-[22px]">{r.title}</h3><p className="mt-2 max-w-sm text-soft">{r.text}</p></li>)}</ol>
          </div>
        </section>
      </main>
      <SiteFooter isOpen={env.inviteCode === ""} />
    </>
  );
}

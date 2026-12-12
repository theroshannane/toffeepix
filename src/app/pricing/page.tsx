import type { Metadata } from "next";
import Link from "next/link";
import { PlanCards } from "@/features/account/plan-cards";
import { PriceTry } from "@/features/landing/price-try";
import { SiteFooter, SiteHeader } from "@/features/landing/site-header";
import { PLANS } from "@/lib/plans";
import { currentUser } from "@/server/current-user";
import { env } from "@/server/env";

export const metadata: Metadata = { title: "Pricing", description: "Credits for pictures, video, sound and films, priced before you make. Failed work is free." };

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
      <SiteHeader isIn={isIn} />
      <main>
        <section className="mx-auto max-w-[1280px] px-5 pt-14 sm:px-8 sm:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_460px]">
            <div>
              <h1 className="text-[clamp(2.4rem,1.3rem+4vw,4.4rem)] leading-[1.04] font-semibold">Pay for what you make, and nothing that fails</h1>
              <p className="mt-5 max-w-md text-lg text-[#475467]">One credit is worth up to eight tenths of a cent of AI time. You start with {PLANS.free.credits} free, no card. Try the numbers here, or open any studio and see the real price there.</p>
              <div className="mt-7 flex flex-wrap gap-3"><Link href="/create" className="btn btn-primary min-h-[50px] px-6 text-base">Open a studio</Link><a href="#plans" className="btn btn-plain min-h-[50px] px-6 text-base">See the plans</a></div>
            </div>
            <PriceTry />
          </div>
        </section>
        <section id="plans" aria-labelledby="plans-title" className="mx-auto max-w-[1280px] scroll-mt-20 px-5 py-24 sm:px-8">
          <h2 id="plans-title" className="mb-8 text-[34px] sm:text-[44px]">Plans</h2>
          <PlanCards action={(id) => <Link href={id === "free" ? "/create" : buy} className={`btn w-full ${id === "pro" ? "btn-primary" : "btn-plain text-ink"}`}>{id === "free" ? "Start making" : `Choose ${PLANS[id].name}`}</Link>} />
          <p className="mt-4 text-sm text-muted">Image and video counts use our standard models.</p>
        </section>
        <section aria-labelledby="rules" className="bg-paper py-24">
          <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
            <h2 id="rules" className="max-w-xl text-[34px] sm:text-[44px]">How credits work</h2>
            <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">{RULES.map((r, i) => <li key={r.title} className="border-t-2 border-ink pt-5"><p className="nums text-sm font-semibold text-violet-deep">0{i + 1}</p><h3 className="mt-2 text-2xl">{r.title}</h3><p className="mt-2 max-w-sm text-[#475467]">{r.text}</p></li>)}</ol>
          </div>
        </section>
      </main>
      <SiteFooter isOpen={env.inviteCode === ""} />
    </>
  );
}

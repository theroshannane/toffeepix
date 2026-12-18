import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PlanCards } from "@/features/account/plan-cards";
import { FilmStrip } from "@/features/landing/film-strip";
import { PriceTry } from "@/features/landing/price-try";
import { SiteFooter, SiteHeader } from "@/features/landing/site-header";
import { landingByCategory } from "@/content/landing";
import { CATEGORY_LABEL, linkLabel } from "@/lib/landing";
import { ExampleWall, FeatureRail, PromoTiles, SectionHead, Spotlight } from "@/features/shell/highlights";
import { env } from "@/server/env";
import { currentUser } from "@/server/current-user";
import { PLANS } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";
import { StructuredData } from "@/features/landing/structured-data";

export const metadata: Metadata = pageMetadata("/");

const LEDGER = [
  { note: "Kling v3 Pro: 5 second video", detail: "Set aside", amount: -105 },
  { note: "The provider could not finish it", detail: "All credits returned", amount: 105 },
];
const STEPS = [
  { title: "Say it", text: "Write what you need the way you would tell a designer. Copilot breaks a bigger job into pieces." },
  { title: "See the price", text: "Every piece shows its credits first. Change the quality, leave pieces out, or stop here for free." },
  { title: "Keep the good ones", text: "Compare frames side by side, approve what works, and use any of them to start the next one." },
];
const WRAP = "mx-auto max-w-[1600px] px-3 sm:px-5";

export default async function LandingPage() {
  const isIn = (await currentUser()) !== null;
  const start = isIn ? { href: "/home", label: "Open the studio" } : { href: "/create", label: "Start making" };
  const isOpen = env.inviteCode === "";
  return (
    <>
      <StructuredData />
      <SiteHeader isIn={isIn} />
      <main className="space-y-16 pt-6 sm:space-y-20">
        <div className={`${WRAP} space-y-8`}>
          <section className="grid items-end gap-x-10 gap-y-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <h1 className="caps rise text-[clamp(2.5rem,1.3rem+4.2vw,5.2rem)]">Know the price<br />before you <span className="text-accent">press make</span></h1>
            <div className="rise lg:pb-2" style={{ animationDelay: "80ms" }}>
              <p className="max-w-md text-[17px] text-soft">Images, short films, voices and whole ad campaigns from a sentence. Each one is priced up front, and free if it fails.</p>
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
                <Link href={start.href} className="btn btn-primary min-h-[50px] px-6 text-base">{start.label}<ArrowRight size={19} aria-hidden="true" /></Link>
                <span className="text-sm text-muted">{isIn ? "Your studio is ready" : `Try any studio now. ${PLANS.free.credits} free credits when you sign up.`}</span>
              </div>
            </div>
          </section>
          <FeatureRail />
        </div>

        <div className={WRAP}><PromoTiles isIn={isIn} /></div>
        <div className={WRAP}><Spotlight /></div>

        <section aria-labelledby="how" className={WRAP}>
          <SectionHead id="how" title="From a sentence to something you can post" />
          <ol className="grid gap-3 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="card p-6">
                <p className="caps nums text-[44px] text-accent">0{i + 1}</p>
                <h3 className="mt-4 text-[22px]">{s.title}</h3>
                <p className="mt-2 max-w-sm text-soft">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="film" className={WRAP}>
          <div className="mb-4 grid items-end gap-x-10 gap-y-2 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <h2 id="film" className="caps text-[22px] sm:text-[26px]">An idea, cut into a short film</h2>
            <p className="max-w-md text-soft">A shot list, then a picture, a clip, a voice and music for each shot. The same face in every one. Redo a shot without touching the rest.</p>
          </div>
          <FilmStrip />
        </section>

        <div className={WRAP}><ExampleWall /></div>

        <section id="price" aria-labelledby="price-title" className={`${WRAP} scroll-mt-16`}>
          <div className="grid items-center gap-10 rounded-[24px] border border-line bg-[radial-gradient(90%_120%_at_0%_0%,rgb(255_178_31/10%),transparent_60%)] p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_460px]">
            <div>
              <h2 id="price-title" className="caps text-[clamp(2rem,1.3rem+2.4vw,3.4rem)]">Try the price.<br /><span className="text-accent">These are the real numbers.</span></h2>
              <p className="mt-4 max-w-md text-[17px] text-soft">One credit is worth up to eight tenths of a cent of AI time. Better models take more credits, and you always see how many.</p>
            </div>
            <PriceTry />
          </div>
          <div className="mt-10">
            <SectionHead id="plans" title="Plans" more={{ href: "/pricing", label: "Compare in detail" }} />
            <PlanCards action={(id) => <Link href={start.href} className="btn btn-light w-full">{id === "free" ? "Start free" : `Choose ${PLANS[id].name}`}</Link>} />
            <p className="mt-4 text-sm text-muted">One payment for 30 days. Plans do not renew by themselves. Image and video counts use our standard models.</p>
          </div>
        </section>

        <section aria-labelledby="refund" className={`${WRAP} grid items-center gap-10 lg:grid-cols-2`}>
          <div><h2 id="refund" className="caps text-[clamp(2rem,1.3rem+2.4vw,3.4rem)]">If it fails,<br /><span className="text-accent">every credit comes back</span></h2><p className="mt-4 max-w-md text-[17px] text-soft">AI models time out, refuse or return something broken. We check each file before it reaches you. When one does not pass, the credits go straight back, with no form to fill in.</p></div>
          <figure className="card p-6 sm:p-8"><figcaption className="text-sm text-muted">Your history, when something goes wrong</figcaption>
            <ul className="nums mt-4">{LEDGER.map((l) => <li key={l.detail} className="flex items-center justify-between gap-4 border-t border-line py-4"><span><span className="block font-medium">{l.note}</span><span className="text-sm text-muted">{l.detail}</span></span><span className={`display text-2xl font-bold ${l.amount > 0 ? "text-green-deep" : ""}`}>{l.amount > 0 ? `+${l.amount}` : l.amount}</span></li>)}<li className="flex items-center justify-between border-t-2 border-field pt-4"><span className="font-semibold">You paid</span><span className="display text-2xl font-bold text-accent">0</span></li></ul>
          </figure>
        </section>
              <section aria-labelledby="tools" className={WRAP}>
          <h2 id="tools" className="caps text-[26px] sm:text-[34px]">Tools people search for</h2>
          <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{landingByCategory().map(([category, pages]) => <nav key={category} aria-label={CATEGORY_LABEL[category]}><p className="kicker text-soft">{CATEGORY_LABEL[category]}</p><ul className="mt-3 space-y-2">{pages.map((p) => <li key={p.slug}><Link href={`/${p.slug}`} className="text-soft transition-colors hover:text-ink">{linkLabel(p.slug)}</Link></li>)}</ul></nav>)}</div>
          <Link href="/tools" className="btn btn-plain mt-6">See every tool and price</Link>
        </section>
      </main>
      <SiteFooter isOpen={isOpen} />
    </>
  );
}

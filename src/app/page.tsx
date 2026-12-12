import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { PlanCards } from "@/features/account/plan-cards";
import { FilmStrip } from "@/features/landing/film-strip";
import { priceOf } from "@/features/landing/price";
import { PriceTry } from "@/features/landing/price-try";
import { SiteFooter, SiteHeader } from "@/features/landing/site-header";
import { FeatureCards } from "@/features/shell/highlights";
import { env } from "@/server/env";
import { currentUser } from "@/server/current-user";
import { PLANS } from "@/lib/plans";

const FRAMES = [
  { src: "/frames/01.webp", span: "sm:col-span-8", w: 4, h: 5, aspect: "4:5", kind: "image", alt: "A pour of coffee into a glass on a wooden counter" },
  { src: "/frames/02.webp", span: "col-span-2 sm:col-span-16", w: 16, h: 10, aspect: "16:9", kind: "video", alt: "A coastal road seen from above at sunrise" },
  { src: "/frames/03.webp", span: "sm:col-span-10", w: 1, h: 1, aspect: "1:1", kind: "image", alt: "A skincare bottle on wet stone" },
  { src: "/frames/04.webp", span: "sm:col-span-8", w: 4, h: 5, aspect: "4:5", kind: "image", alt: "A woman in a linen jacket laughing by a window" },
  { src: "/frames/05.webp", span: "sm:col-span-10", w: 1, h: 1, aspect: "1:1", kind: "video", alt: "A running shoe caught mid-stride on wet tarmac" },
  { src: "/frames/06.webp", span: "col-span-2 sm:col-span-16", w: 16, h: 10, aspect: "16:9", kind: "image", alt: "A dining table set for friends at dusk" },
];
/** Opens Create with this picture's description, shape and kind already filled in. */
const tryIt = (f: (typeof FRAMES)[number]) => `/create?${new URLSearchParams({ kind: f.kind, prompt: f.alt, aspect: f.aspect, quality: "standard" })}`;
const LEDGER = [
  { note: "Kling v3 Pro: 5 second video", detail: "Set aside", amount: -105 },
  { note: "The provider could not finish it", detail: "All credits returned", amount: 105 },
];
const STEPS = [
  { title: "Say it", text: "Write what you need the way you would tell a designer. Copilot breaks a bigger job into pieces." },
  { title: "See the price", text: "Every piece shows its credits first. Change the quality, leave pieces out, or stop here for free." },
  { title: "Keep the good ones", text: "Compare frames side by side, approve what works, and use any of them to start the next one." },
];

export default async function LandingPage() {
  const isIn = (await currentUser()) !== null;
  const start = isIn ? { href: "/home", label: "Open the studio" } : { href: "/create", label: "Start making" };
  const isOpen = env.inviteCode === "";
  const captions = [priceOf("image", "standard"), priceOf("video", "standard"), priceOf("image", "premium"), priceOf("image", "standard"), priceOf("video", "economy"), priceOf("image", "economy")];
  return (
    <>
      <SiteHeader isIn={isIn} />
      <main>
        <section className="mx-auto max-w-[1280px] px-5 pt-14 sm:px-8 sm:pt-20">
          <div className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <h1 className="rise text-[clamp(2.6rem,1.2rem+5.4vw,5.4rem)] leading-[1.02] font-semibold">Know the price before you press make.</h1>
            <div className="rise lg:pb-3" style={{ animationDelay: "80ms" }}>
              <p className="max-w-md text-lg text-[#475467]">Images, short films, voices and whole ad campaigns, from a sentence. Each one is priced up front, and free if it fails.</p>
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3"><Link href={start.href} className="btn btn-primary min-h-[52px] px-6 text-base">{start.label}<ArrowRight size={19} /></Link><span className="text-sm text-muted">{isIn ? `${PLANS.free.credits} credits, no card` : `Try any studio now. Sign up when you make, with ${PLANS.free.credits} free credits.`}</span></div>
            </div>
          </div>
          <div className="light-table rise mt-12 rounded-[30px] p-4 sm:p-6" style={{ animationDelay: "160ms" }}>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(34,minmax(0,1fr))] sm:gap-4">
              {FRAMES.map((f, i) => (
                <li key={f.src} className={f.span}>
                  <Link href={tryIt(f)} className="group relative block overflow-hidden rounded-2xl" aria-label={`Try this: ${f.alt}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f.src} alt={f.alt} width={f.w * 100} height={f.h * 100} loading={i < 3 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : undefined} className="aspect-(--shape) w-full rounded-2xl object-cover sm:aspect-auto sm:h-[clamp(180px,23.5vw,330px)]" style={{ ["--shape" as string]: `${f.w} / ${f.h}` }} />
                  <span className="absolute right-3 bottom-3 rounded-full bg-white/90 px-3.5 py-1.5 text-[13px] font-medium text-ink shadow-lift backdrop-blur transition-all sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100 sm:group-focus-visible:translate-y-0 sm:group-focus-visible:opacity-100">Try this</span>
                  </Link>
                  <p className="nums mt-1.5 flex justify-between gap-2 text-[13px] text-soft"><span><strong className="font-semibold text-ink">0{i + 1}</strong> <span className="hidden sm:inline">{i === 1 || i === 4 ? "Video" : "Image"}</span></span><span>{captions[i]!.credits} {captions[i]!.credits === 1 ? "credit" : "credits"}</span></p>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-2 text-right text-[12px] text-muted">Example pictures, with what each would cost to make here. Open one to make your own.</p>
        </section>

        <section aria-labelledby="studios" className="mx-auto max-w-[1280px] px-5 pt-24 sm:px-8 sm:pt-32">
          <div className="mb-10 grid items-end gap-x-12 gap-y-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"><h2 id="studios" className="max-w-xl text-[34px] sm:text-[44px]">Every studio is open. Look around first.</h2><p className="max-w-md text-lg text-[#475467]">Set things up and see the price without an account. We only ask you to sign up when you press make, and what you set up stays put.</p></div>
          <FeatureCards heading={false} />
        </section>

        <section aria-labelledby="how" className="mx-auto max-w-[1280px] px-5 py-24 sm:px-8 sm:py-32">
          <h2 id="how" className="max-w-xl text-[34px] sm:text-[44px]">From a sentence to something you can post</h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">{STEPS.map((s, i) => <li key={s.title} className="border-t-2 border-ink pt-5"><p className="nums text-sm font-semibold text-violet-deep">0{i + 1}</p><h3 className="mt-2 text-2xl">{s.title}</h3><p className="mt-2 max-w-sm text-[#475467]">{s.text}</p></li>)}</ol>
        </section>

        <section aria-labelledby="film" className="mx-auto max-w-[1280px] px-5 pb-24 sm:px-8 sm:pb-32">
          <div className="mb-10 grid items-end gap-x-12 gap-y-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"><h2 id="film" className="max-w-xl text-[34px] sm:text-[44px]">An idea, cut into a short film</h2><p className="max-w-md text-lg text-[#475467]">Get a shot list, then a picture, a clip, a voice and music for it. Keep the same face in every shot. Redo one without touching the rest.</p></div>
          <FilmStrip />
        </section>

        <section id="price" aria-labelledby="price-title" className="scroll-mt-16 bg-paper py-24 sm:py-32">
          <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
            <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_460px]">
              <div><h2 id="price-title" className="max-w-lg text-[34px] sm:text-[44px]">Try the price. These are the real numbers.</h2><p className="mt-4 max-w-md text-lg text-[#475467]">One credit is worth up to eight tenths of a cent of AI time. Better models take more credits, and you always see how many.</p></div>
              <PriceTry />
            </div>
            <div className="mt-20"><h2 className="sr-only">Plans</h2><PlanCards action={(id) => <Link href={start.href} className={`btn w-full ${id === "pro" ? "btn-primary" : "btn-plain text-ink"}`}>{id === "free" ? "Start free" : `Choose ${PLANS[id].name}`}</Link>} /><p className="mt-4 text-sm text-muted">One payment for 30 days. Plans do not renew by themselves. Image and video counts use our standard models.</p></div>
          </div>
        </section>

        <section aria-labelledby="refund" className="mx-auto grid max-w-[1280px] items-center gap-12 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-2">
          <div><h2 id="refund" className="max-w-md text-[34px] sm:text-[44px]">If it fails, you get every credit back</h2><p className="mt-4 max-w-md text-lg text-[#475467]">AI models time out, refuse or return something broken. We check each file before it reaches you. When one does not pass, the credits go straight back, with no form to fill in.</p></div>
          <figure className="card p-6 sm:p-8"><figcaption className="text-sm text-muted">Your history, when something goes wrong</figcaption>
            <ul className="nums mt-4">{LEDGER.map((l) => <li key={l.detail} className="flex items-center justify-between gap-4 border-t border-line py-4"><span><span className="block font-medium">{l.note}</span><span className="text-sm text-muted">{l.detail}</span></span><span className={`display text-2xl font-semibold ${l.amount > 0 ? "text-green-deep" : ""}`}>{l.amount > 0 ? `+${l.amount}` : l.amount}</span></li>)}<li className="flex items-center justify-between border-t-2 border-ink pt-4"><span className="font-semibold">You paid</span><span className="display text-2xl font-semibold">0</span></li></ul>
          </figure>
        </section>
      </main>
      <SiteFooter isOpen={isOpen} />
    </>
  );
}

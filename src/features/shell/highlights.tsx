"use client";

import { ArrowRight, AudioLines, Blocks, ChevronLeft, ChevronRight, Clapperboard, Film, Image as ImageIcon, Pause, Play, Sparkles, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { priceOf } from "@/features/landing/price";
import { PLANS } from "@/lib/plans";
import { Tag } from "./top-nav";

const link = (path: string, params: Record<string, string>) => `${path}?${new URLSearchParams(params)}`;

const MOTION = "(prefers-reduced-motion: reduce)";
const watchMotion = (change: () => void) => {
  const query = window.matchMedia(MOTION);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};
/** True when the person has asked for less motion. Assumed on the server, so nothing moves before we know. */
function useCalm(): boolean {
  return useSyncExternalStore(watchMotion, () => window.matchMedia(MOTION).matches, () => true);
}

/** A section title in capitals, with an optional link on the right. */
export function SectionHead({ id, title, more }: { id: string; title: string; more?: { href: string; label: string } }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 id={id} className="caps text-[22px] sm:text-[26px]">{title}</h2>
      {more && <Link href={more.href} className="text-sm font-medium text-soft hover:text-ink">{more.label}</Link>}
    </div>
  );
}

/* ---------- The rail of featured studios ---------- */

interface Feature { href: string; title: string; src: string; alt: string }

const RAIL: Feature[] = [
  { href: link("/create", { kind: "image", model: "qwen-image" }), title: "Qwen-Image: open-source pictures", src: "/frames/03.webp", alt: "A skincare bottle on wet stone" },
  { href: link("/create", { kind: "video", model: "ltx-2.3" }), title: "LTX-2.3: video with sound", src: "/frames/05.webp", alt: "A running shoe caught mid-stride on wet tarmac" },
  { href: "/film", title: "Short films, shot by shot", src: "/frames/02.webp", alt: "A coastal road seen from above at sunrise" },
  { href: "/designs", title: "Posts with words you can edit", src: "/frames/01.webp", alt: "A pour of coffee into a glass on a wooden counter" },
  { href: "/motion", title: "Copy a movement onto a photo", src: "/frames/04.webp", alt: "A woman in a linen jacket laughing by a window" },
  { href: "/worlds", title: "Worlds to set a scene in", src: "/frames/06.webp", alt: "A dining table set for friends at dusk" },
];

/** Big picture cards in a row that scrolls sideways, each opening a studio. */
export function FeatureRail() {
  const rail = useRef<HTMLUListElement>(null);
  const move = (by: number) => rail.current?.scrollBy({ left: by * rail.current.clientWidth * 0.9, behavior: "smooth" });
  const arrow = "grid size-10 place-items-center rounded-full border border-field bg-canvas/80 text-ink backdrop-blur transition-colors hover:bg-hover";
  return (
    <section aria-label="Featured studios" className="relative">
      <ul ref={rail} className="rail -mx-3 flex scroll-px-3 gap-4 overflow-x-auto px-3 pb-1 sm:-mx-5 sm:scroll-px-5 sm:px-5">
        {RAIL.map((f, i) => (
          <li key={f.href} className="w-[84%] shrink-0 sm:w-[46%] lg:w-[calc((100%-2rem)/3)]">
            <Link href={f.href} className="group block">
              <span className="block overflow-hidden rounded-2xl ring-1 ring-line">
                <img src={f.src} alt={f.alt} loading={i < 3 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : undefined} width={1280} height={720} className="aspect-[16/9] w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
              </span>
              <span className={`kicker mt-3 block ${i === 0 ? "text-accent" : "text-ink"}`}>{f.title}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="pointer-events-none absolute inset-x-0 top-[calc(50%-34px)] hidden justify-between sm:flex">
        <button type="button" onClick={() => move(-1)} aria-label="Scroll back" className={`${arrow} pointer-events-auto -ml-2`}><ChevronLeft size={20} aria-hidden="true" /></button>
        <button type="button" onClick={() => move(1)} aria-label="Scroll on" className={`${arrow} pointer-events-auto -mr-2`}><ChevronRight size={20} aria-hidden="true" /></button>
      </div>
    </section>
  );
}

/* ---------- The offer card and the tool tiles ---------- */

interface Tool { href: string; title: string; does: string; icon: LucideIcon; tag?: string }

const TOOLS: Tool[] = [
  { href: link("/create", { kind: "image", model: "qwen-image" }), title: "Qwen-Image", does: "Pictures with clear words in them", icon: ImageIcon, tag: "Open source" },
  { href: link("/create", { kind: "video", model: "ltx-2.3" }), title: "LTX-2.3", does: "1080p video with sound", icon: Clapperboard, tag: "Open source" },
  { href: link("/create", { kind: "video", model: "kling-v3-pro" }), title: "Kling v3 Pro", does: "Cinematic video with sound", icon: Film, tag: "Top" },
  { href: "/film", title: "Short films", does: "Shot list, shots, voice and music", icon: Film },
  { href: "/sound?use=music", title: "ACE-Step music", does: "Instrumental music, up to 2 minutes", icon: AudioLines, tag: "Open source" },
  { href: "/workflows", title: "Workflows", does: "Make it once, run it again", icon: Blocks, tag: "New" },
];

/** The sign-up offer beside six tools, the way the home page leads into the studios. */
/** `canBuy` is whether a signed-in person can buy credits yet; until then the tile sends them to make something. */
export function PromoTiles({ isIn, canBuy = false }: { isIn: boolean; canBuy?: boolean }) {
  const toBilling = isIn && canBuy;
  return (
    <section aria-label="Start here" className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
      <div className="relative isolate flex min-h-[280px] flex-col items-center justify-center overflow-hidden rounded-[20px] px-6 py-10 text-center ring-1 ring-white/10">
        <span className="absolute inset-0 -z-10 bg-[radial-gradient(130%_100%_at_50%_118%,#ffb21f_0%,#8a4a03_26%,#241505_52%,#0e0e11_78%)]" aria-hidden="true" />
        <span className="rounded-full bg-black/35 px-3 py-1 text-[12px] font-semibold text-accent-deep ring-1 ring-accent/30">{isIn ? "Your account" : "On sign-up"}</span>
        <p className="caps mt-4 text-[clamp(1.8rem,1.2rem+1.8vw,2.6rem)]">{isIn ? "Every failed job" : `${PLANS.free.credits} free credits`}<br /><span className="text-accent">{isIn ? "comes back free" : "No card needed"}</span></p>
        <p className="mt-3 max-w-xs text-[14px] text-soft">See the price of every piece before you make it. If a model fails, the credits come straight back.</p>
        <Link href={toBilling ? "/billing" : "/create"} className="btn btn-primary mt-6 min-h-[48px] px-6">{toBilling ? "Add credits" : "Start making"}<ArrowRight size={18} aria-hidden="true" /></Link>
      </div>
      <ul className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        {TOOLS.map((t) => (
          <li key={t.title}>
            <Link href={t.href} className="tile group flex h-full min-h-[128px] flex-col justify-between p-4">
              <span className="flex items-start justify-between gap-2">
                <span className="grid size-10 place-items-center rounded-[10px] bg-white/6 text-ink ring-1 ring-white/10" aria-hidden="true"><t.icon size={19} strokeWidth={1.9} /></span>
                {t.tag && <Tag text={t.tag} />}
              </span>
              <span className="mt-4 block">
                <span className="block text-[17px] font-semibold text-ink">{t.title}</span>
                <span className="mt-0.5 block truncate text-[14px] text-muted">{t.does}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- The framed slideshow ---------- */

interface Slide { kind: string; src: string; alt: string; prompt: string; href: string; cta: string }

const SLIDES: Slide[] = [
  { kind: "Product ad", src: "/frames/05.webp", alt: "A running shoe caught mid-stride on wet tarmac", prompt: "A running shoe caught mid-stride on wet tarmac, slow motion, low angle", href: link("/create", { kind: "video", prompt: "A running shoe caught mid-stride on wet tarmac, slow motion, low angle", aspect: "9:16", quality: "standard" }), cta: "Make this video" },
  { kind: "Short film", src: "/frames/02.webp", alt: "A coastal road seen from above at sunrise", prompt: "A woman drives the coast road home at sunrise, after ten years away", href: link("/film", { idea: "A woman drives the coast road home at sunrise, after ten years away" }), cta: "Plan this film" },
  { kind: "Social post", src: "/frames/01.webp", alt: "A pour of coffee into a glass on a wooden counter", prompt: "Our new autumn coffee blend, now pouring in every cafe", href: link("/designs", { words: "Our new autumn coffee blend, now pouring in every cafe" }), cta: "Make these posts" },
  { kind: "Product photo", src: "/frames/03.webp", alt: "A skincare bottle on wet stone", prompt: "A skincare bottle on wet stone, soft morning light", href: link("/create", { kind: "image", prompt: "A skincare bottle on wet stone, soft morning light", aspect: "1:1", quality: "standard" }), cta: "Make this picture" },
];

const SLIDE_MS = 7000;
const TYPE_MS = 28;

/** The prompt, typed out for sighted people. Screen readers get the whole sentence at once. */
function Typed({ text, isTyping }: { text: string; isTyping: boolean }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!isTyping || shown >= text.length) return;
    const timer = setTimeout(() => setShown((n) => n + 1), TYPE_MS);
    return () => clearTimeout(timer);
  }, [isTyping, shown, text.length]);
  const visible = isTyping ? text.slice(0, shown) : text;
  return (
    <p className="text-[15px] leading-snug text-white sm:text-[17px]">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{visible}{isTyping && shown < text.length && <span className="ml-0.5 inline-block h-[1.1em] w-[2px] translate-y-[3px] bg-accent" />}</span>
    </p>
  );
}

/**
 * A slideshow of things to make inside a toffee frame, each opening its studio with the prompt filled in.
 * It moves on by itself only when the person allows motion, stops while they point at it or use the keyboard in it,
 * and has its own pause button.
 */
export function Spotlight() {
  const isCalm = useCalm();
  const [at, setAt] = useState(0);
  const [isStopped, setStopped] = useState(false);
  const [isHeld, setHeld] = useState(false);
  const isRunning = !isCalm && !isStopped && !isHeld;
  const go = (to: number) => setAt((to + SLIDES.length) % SLIDES.length);

  useEffect(() => {
    if (!isRunning) return;
    const timer = setTimeout(() => setAt((n) => (n + 1) % SLIDES.length), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [at, isRunning]);

  return (
    <section aria-labelledby="ideas" aria-roledescription="carousel">
      <SectionHead id="ideas" title="Ideas to try" />
      <div
        className="showcase relative aspect-[4/5] overflow-hidden bg-canvas sm:aspect-[21/9]"
        aria-live={isRunning ? "off" : "polite"}
        onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false); }}
      >
        {SLIDES.map((slide, i) => {
          const isHere = i === at;
          return (
            <div key={slide.kind} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${SLIDES.length}: ${slide.kind}`} inert={!isHere} className={`absolute inset-0 transition-opacity duration-700 ${isHere ? "opacity-100" : "opacity-0"}`}>
              <img src={slide.src} alt={slide.alt} loading={i === 0 ? "eager" : "lazy"} className="size-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/20" aria-hidden="true" />
              <span className="kicker absolute top-4 left-4 rounded-lg bg-black/55 px-3 py-1.5 text-white backdrop-blur sm:top-5 sm:left-5">{slide.kind}</span>
              <div className="absolute inset-x-4 bottom-5 flex flex-col items-center gap-4 text-center sm:bottom-7">
                <div className="max-w-[640px] rounded-xl bg-black/45 px-4 py-2.5 backdrop-blur-md">
                  <p className="mb-0.5 flex items-center justify-center gap-1.5 text-[12px] font-medium text-white/75"><Sparkles size={13} aria-hidden="true" />Try this prompt</p>
                  {isHere && <Typed key={at} text={slide.prompt} isTyping={isRunning} />}
                </div>
                <Link href={slide.href} className="btn btn-primary min-h-[48px] px-6 text-[15px]"><Sparkles size={17} aria-hidden="true" />{slide.cta}</Link>
              </div>
            </div>
          );
        })}
        <div className="absolute top-3 right-3 flex flex-col items-center gap-1 sm:top-4 sm:right-4">
          {!isCalm && <button type="button" onClick={() => setStopped((s) => !s)} aria-label={isStopped ? "Play the slideshow" : "Pause the slideshow"} className="grid size-10 place-items-center rounded-full bg-black/55 text-white backdrop-blur hover:bg-black/75">{isStopped ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}</button>}
          {SLIDES.map((slide, i) => (
            <button key={slide.kind} type="button" onClick={() => go(i)} aria-label={`Show idea ${i + 1}: ${slide.kind}`} aria-current={i === at ? "true" : undefined} className="grid size-8 place-items-center">
              <span className={`block w-1.5 rounded-full transition-all ${i === at ? "h-6 bg-white" : "h-1.5 bg-white/45"}`} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- The wall of example frames ---------- */

const WALL = [
  { src: "/frames/02.webp", w: 16, h: 10, aspect: "16:9", kind: "video", alt: "A coastal road seen from above at sunrise" },
  { src: "/frames/04.webp", w: 4, h: 5, aspect: "4:5", kind: "image", alt: "A woman in a linen jacket laughing by a window" },
  { src: "/frames/03.webp", w: 1, h: 1, aspect: "1:1", kind: "image", alt: "A skincare bottle on wet stone" },
  { src: "/frames/01.webp", w: 4, h: 5, aspect: "4:5", kind: "image", alt: "A pour of coffee into a glass on a wooden counter" },
  { src: "/frames/06.webp", w: 16, h: 10, aspect: "16:9", kind: "image", alt: "A dining table set for friends at dusk" },
  { src: "/frames/05.webp", w: 1, h: 1, aspect: "1:1", kind: "video", alt: "A running shoe caught mid-stride on wet tarmac" },
] as const;

/** Example frames in uneven columns, each priced and ready to remake. */
export function ExampleWall() {
  return (
    <section aria-labelledby="examples">
      <SectionHead id="examples" title="Example frames" />
      <ul className="columns-2 gap-3 md:columns-3">
        {WALL.map((f) => {
          const price = priceOf(f.kind, "standard");
          const href = link("/create", { kind: f.kind, prompt: f.alt, aspect: f.aspect, quality: "standard" });
          return (
            <li key={f.src} className="mb-3 break-inside-avoid">
              <Link href={href} className="group relative block overflow-hidden rounded-2xl ring-1 ring-line" aria-label={`Make one like this: ${f.alt}, ${price.credits} credits`}>
                <img src={f.src} alt={f.alt} width={f.w * 100} height={f.h * 100} loading="lazy" className="w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" style={{ aspectRatio: `${f.w} / ${f.h}` }} />
                <span className="absolute inset-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/70 via-transparent to-transparent p-3 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100" aria-hidden="true">
                  <span className="text-[13px] font-medium text-white">{f.kind === "video" ? "Video" : "Image"}, {price.credits} credits</span>
                  <span className="rounded-lg bg-accent px-2.5 py-1 text-[13px] font-semibold text-accent-ink">Make one</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-1 text-[12px] text-muted">Example pictures with what each would cost to make here at standard quality.</p>
    </section>
  );
}

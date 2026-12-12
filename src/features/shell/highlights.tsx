"use client";

import { ArrowRight, ArrowUpRight, AudioLines, Blocks, Box, ChevronLeft, ChevronRight, Clapperboard, Film, Image as ImageIcon, LayoutTemplate, MessageSquareText, Pause, Play, ShoppingBag, Sparkles, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Tag } from "./top-nav";

interface Slide { kind: string; icon: LucideIcon; src: string; alt: string; prompt: string; href: string; cta: string }

const link = (path: string, params: Record<string, string>) => `${path}?${new URLSearchParams(params)}`;

const SLIDES: Slide[] = [
  { kind: "Product ad", icon: ShoppingBag, src: "/frames/05.webp", alt: "A running shoe caught mid-stride on wet tarmac", prompt: "A running shoe caught mid-stride on wet tarmac, slow motion, low angle", href: link("/create", { kind: "video", prompt: "A running shoe caught mid-stride on wet tarmac, slow motion, low angle", aspect: "9:16", quality: "standard" }), cta: "Make this video" },
  { kind: "Short film", icon: Film, src: "/frames/02.webp", alt: "A coastal road seen from above at sunrise", prompt: "A woman drives the coast road home at sunrise, after ten years away", href: link("/film", { idea: "A woman drives the coast road home at sunrise, after ten years away" }), cta: "Plan this film" },
  { kind: "Social post", icon: LayoutTemplate, src: "/frames/01.webp", alt: "A pour of coffee into a glass on a wooden counter", prompt: "Our new autumn coffee blend, now pouring in every cafe", href: link("/designs", { words: "Our new autumn coffee blend, now pouring in every cafe" }), cta: "Make these posts" },
  { kind: "Product photo", icon: ImageIcon, src: "/frames/03.webp", alt: "A skincare bottle on wet stone", prompt: "A skincare bottle on wet stone, soft morning light", href: link("/create", { kind: "image", prompt: "A skincare bottle on wet stone, soft morning light", aspect: "1:1", quality: "standard" }), cta: "Make this picture" },
];

const SLIDE_MS = 7000;
const TYPE_MS = 28;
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
    <p className="text-[17px] leading-snug text-white sm:text-[19px]">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{visible}{isTyping && shown < text.length && <span className="ml-0.5 inline-block h-[1.1em] w-[2px] translate-y-[3px] bg-white" />}</span>
    </p>
  );
}

/**
 * A slideshow of things to make, each opening its studio with the prompt filled in.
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

  const button = "grid h-11 w-11 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:bg-paper";
  return (
    <section aria-labelledby="ideas" aria-roledescription="carousel" className="mb-12">
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 id="ideas" className="text-2xl">Ideas to try</h2>
        <div className="flex items-center gap-2">
          {!isCalm && <button type="button" onClick={() => setStopped((s) => !s)} aria-label={isStopped ? "Play the slideshow" : "Pause the slideshow"} className={button}>{isStopped ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}</button>}
          <button type="button" onClick={() => go(at - 1)} aria-label="Previous idea" className={button}><ChevronLeft size={20} aria-hidden="true" /></button>
          <button type="button" onClick={() => go(at + 1)} aria-label="Next idea" className={button}><ChevronRight size={20} aria-hidden="true" /></button>
        </div>
      </div>
      <div
        className="relative aspect-[4/5] overflow-hidden rounded-[28px] bg-ink shadow-lift sm:aspect-[21/9]"
        aria-live={isRunning ? "off" : "polite"}
        onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false); }}
      >
        {SLIDES.map((slide, i) => {
          const isHere = i === at;
          return (
            <div key={slide.kind} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${SLIDES.length}: ${slide.kind}`} inert={!isHere} className={`absolute inset-0 transition-opacity duration-700 ${isHere ? "opacity-100" : "opacity-0"}`}>
              <img src={slide.src} alt={slide.alt} loading={i === 0 ? "eager" : "lazy"} className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/5" aria-hidden="true" />
              <span className="absolute top-4 left-4 flex min-h-[34px] items-center gap-2 rounded-full bg-white/95 px-3.5 text-sm font-semibold text-ink sm:top-6 sm:left-6"><slide.icon size={16} aria-hidden="true" />{slide.kind}</span>
              <div className="absolute inset-x-4 bottom-4 flex flex-col gap-4 rounded-3xl bg-black/55 p-4 backdrop-blur-md sm:inset-x-auto sm:bottom-6 sm:left-6 sm:max-w-[640px] sm:flex-row sm:items-end sm:p-5">
                <div className="min-w-0 flex-1">
                  <p className="mb-1 flex items-center gap-1.5 text-[13px] font-medium text-white/85"><Sparkles size={14} aria-hidden="true" />Try this prompt</p>
                  {isHere && <Typed key={at} text={slide.prompt} isTyping={isRunning} />}
                </div>
                <Link href={slide.href} className="btn shrink-0 bg-white text-ink hover:bg-blue-wash">{slide.cta}<ArrowRight size={18} aria-hidden="true" /></Link>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex justify-center gap-1">
        {SLIDES.map((slide, i) => (
          <button key={slide.kind} type="button" onClick={() => go(i)} aria-label={`Show idea ${i + 1}: ${slide.kind}`} aria-current={i === at ? "true" : undefined} className="grid h-11 w-11 place-items-center rounded-full">
            <span className={`block h-2 rounded-full transition-all ${i === at ? "w-6 bg-ink" : "w-2 bg-field"}`} aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
}

interface Feature { href: string; title: string; does: string; icon: LucideIcon; tag?: string }

const FEATURES: Feature[] = [
  { href: "/create?kind=image", title: "Pictures", does: "From a sentence. Square, tall or wide.", icon: ImageIcon, tag: "From 1 credit" },
  { href: "/create?kind=video", title: "Video", does: "From a sentence, or bring a photo and make it move.", icon: Clapperboard },
  { href: "/film", title: "Short films", does: "A shot list, then every shot, voice and the music.", icon: Film, tag: "Voice and music" },
  { href: "/sound", title: "Voices and music", does: "A voice-over, a jingle, or the sound of rain.", icon: AudioLines },
  { href: "/designs", title: "Posts", does: "Square, story and banner. The words stay editable.", icon: LayoutTemplate, tag: "Editable text" },
  { href: "/objects", title: "3D objects", does: "A model you can turn around and download.", icon: Box, tag: "New" },
  { href: "/copilot", title: "Copilot", does: "Say what you need. It plans the pieces and prices them.", icon: MessageSquareText },
  { href: "/workflows", title: "Workflows", does: "Make it once, then run it again with a spending limit.", icon: Blocks, tag: "New" },
];

/** What each studio is for, with a tag only where it is true and useful. */
export function FeatureCards({ heading = true }: { heading?: boolean }) {
  return (
    <section aria-labelledby={heading ? "studios-list" : undefined} aria-label={heading ? undefined : "Studios"} className="mb-14">
      {heading && <h2 id="studios-list" className="mb-4 text-2xl">Every studio</h2>}
      <ul className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <li key={f.href}>
            <Link href={f.href} className="group flex h-full min-h-[148px] flex-col rounded-3xl border border-line bg-white p-4 shadow-rest transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-field hover:shadow-lift sm:p-5">
              <span className="flex flex-wrap items-start justify-between gap-2">
                <span className="grid h-11 w-11 place-items-center rounded-2xl border border-line bg-paper text-soft transition-colors group-hover:text-blue-deep" aria-hidden="true"><f.icon size={21} strokeWidth={1.8} /></span>
                {f.tag && <Tag text={f.tag} />}
              </span>
              <span className="mt-4 flex items-center gap-1.5 text-[16px] font-semibold text-ink sm:text-[17px]">{f.title}<ArrowUpRight size={17} className="text-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" /></span>
              <span className="mt-1 text-[13.5px] leading-snug text-soft sm:text-[14px]">{f.does}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

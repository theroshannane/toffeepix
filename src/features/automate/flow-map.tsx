"use client";

import { CircleAlert, CircleCheck, CircleDashed, CircleHelp, CircleX } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Spinner } from "@/components/ui";
import { columns, waitsFor, type Step, type StepState } from "@/lib/workflow";
import { aboutStep, STEP_ICON, toneOf } from "./step-look";

interface Size { w: number; h: number; gapX: number; gapY: number }
const FULL: Size = { w: 208, h: 88, gapX: 52, gapY: 18 };
const SMALL: Size = { w: 34, h: 34, gapX: 20, gapY: 8 };
const PAD = 10;

interface Placed { step: Step; x: number; y: number }

/** Where every step goes: one column for each stage, steps side by side one above the other. */
function place(steps: readonly Step[], size: Size): { spots: Placed[]; width: number; height: number } {
  const at = columns(steps);
  const stages = Math.max(0, ...Object.values(at)) + 1;
  const stacks = Array.from({ length: steps.length === 0 ? 0 : stages }, (_, i) => steps.filter((s) => at[s.id] === i));
  const tallest = Math.max(1, ...stacks.map((s) => s.length));
  const height = tallest * size.h + (tallest - 1) * size.gapY;
  const spots = stacks.flatMap((stack, i) => { const own = stack.length * size.h + (stack.length - 1) * size.gapY; return stack.map((step, j) => ({ step, x: PAD + i * (size.w + size.gapX), y: PAD + (height - own) / 2 + j * (size.h + size.gapY) })); });
  return { spots, width: stacks.length * (size.w + size.gapX) - size.gapX + PAD * 2, height: height + PAD * 2 };
}

/** The lines worth drawing: a step that is already reached through another is left out. */
function links(steps: readonly Step[]): [string, string][] {
  const before = new Map(steps.map((s) => [s.id, waitsFor(s, steps)]));
  // Steps only wait for earlier ones, so going through them in order finds everything behind each.
  const behind = new Map<string, Set<string>>();
  for (const s of steps) { const all = new Set<string>(); for (const d of before.get(s.id) ?? []) { all.add(d); for (const e of behind.get(d) ?? []) all.add(e); } behind.set(s.id, all); }
  return steps.flatMap((s) => { const direct = before.get(s.id) ?? []; return direct.filter((d) => !direct.some((e) => e !== d && behind.get(e)?.has(d))).map((d): [string, string] => [d, s.id]); });
}

function Lines({ steps, spots, size, width, height }: { steps: readonly Step[]; spots: Placed[]; size: Size; width: number; height: number }) {
  const gradient = useId();
  const spot = (id: string) => spots.find((s) => s.step.id === id)!;
  return (
    <svg width={width} height={height} className="pointer-events-none absolute inset-0" aria-hidden="true">
      <defs><linearGradient id={gradient} x1="0" x2="1"><stop offset="0" stopColor="#c3ccd9" /><stop offset="1" stopColor="#98a2b3" /></linearGradient></defs>
      {links(steps).map(([from, to]) => { const [a, b] = [spot(from), spot(to)]; const [x1, y1, x2, y2] = [a.x + size.w, a.y + size.h / 2, b.x, b.y + size.h / 2]; const mid = Math.min(size.gapX, (x2 - x1) / 2); const isFlat = Math.abs(y1 - y2) < 0.5; return <path key={`${from}-${to}`} d={`M${x1},${y1} C${x1 + mid},${y1} ${x2 - mid},${y2} ${x2},${y2}`} fill="none" stroke={isFlat ? "#b4bfce" : `url(#${gradient})`} strokeWidth={1.75} strokeDasharray={b.step.when?.step === from ? "4 4" : undefined} />; })}
    </svg>
  );
}

const STATE = {
  done: { icon: <CircleCheck size={16} className="text-green" />, word: "Done" }, running: { icon: <Spinner label="Working" />, word: "Working" }, asking: { icon: <CircleHelp size={16} className="text-violet" />, word: "Asking you" },
  failed: { icon: <CircleX size={16} className="text-red-deep" />, word: "Went wrong" }, skipped: { icon: <CircleDashed size={16} className="text-muted" />, word: "Not needed" },
} as const;

interface Props { steps: readonly Step[]; picked?: string | null; onPick?: (id: string) => void; problems?: Record<string, string>; states?: Record<string, StepState>; prices?: Record<string, { credits: number }> }

/** A workflow drawn from left to right. */
/** Which sides have more to see. */
function useEdges(width: number) {
  const box = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    look();
    const watch = new ResizeObserver(look);
    watch.observe(el);
    el.addEventListener("scroll", look, { passive: true });
    return () => { watch.disconnect(); el.removeEventListener("scroll", look); };
  }, [width]);
  const fade = `linear-gradient(90deg, ${edges.left ? "transparent, #000 48px" : "#000"}, ${edges.right ? "#000 calc(100% - 64px), transparent" : "#000"})`;
  return { box, style: edges.left || edges.right ? { maskImage: fade, WebkitMaskImage: fade } : undefined, more: edges.right };
}

export function FlowMap({ steps, picked, onPick, problems = {}, states, prices }: Props) {
  const { spots, width, height } = place(steps, FULL);
  const { box, style, more } = useEdges(width);
  useEffect(() => { if (picked) box.current?.querySelector(`[data-step="${picked}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }); }, [picked, box]);
  return (
    <>
    <div ref={box} style={style} className="overflow-x-auto overscroll-x-contain [scrollbar-width:thin]" tabIndex={-1}>
      <div className="relative mx-auto" style={{ width, height }}>
        <Lines steps={steps} spots={spots} size={FULL} width={width} height={height} />
        <ol className="contents">{spots.map(({ step, x, y }) => {
          const Icon = STEP_ICON[step.kind];
          const state = states?.[step.id];
          const bad = problems[step.id];
          const cost = prices?.[step.id]?.credits ?? 0;
          return (
            <li key={step.id} data-step={step.id} className="absolute" style={{ left: x, top: y, width: FULL.w, height: FULL.h }}>
              <button type="button" onClick={() => onPick?.(step.id)} disabled={!onPick} aria-pressed={onPick ? picked === step.id : undefined} title={bad}
                className={`relative flex size-full flex-col items-start justify-center gap-1.5 overflow-hidden rounded-[18px] border bg-surface px-3.5 text-left shadow-rest transition-[box-shadow,border-color,opacity] enabled:hover:shadow-lift aria-pressed:border-accent aria-pressed:ring-3 aria-pressed:ring-accent/20 ${state?.status === "skipped" || (states && !state) ? "opacity-55" : ""} ${bad ? "border-red-deep/40" : ""}`}>
                <span className="flex w-full items-center gap-2">
                  <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${toneOf(step.kind).chip}`}><Icon size={16} /></span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{step.name}</span>
                  {state ? <><span className="sr-only">{STATE[state.status].word}</span><span className="[&_svg]:size-4">{STATE[state.status].icon}</span></> : bad ? <CircleAlert size={16} className="shrink-0 text-red-deep" aria-label={bad} /> : cost > 0 ? <span className="nums shrink-0 rounded-full bg-paper px-1.5 text-[12px] font-medium text-soft">{cost}</span> : null}
                </span>
                <span className="line-clamp-2 w-full text-[12px] leading-snug text-muted">{step.when && <b className="font-semibold text-violet-deep">If {step.when.is}. </b>}{aboutStep(step, steps)}</span>
              </button>
            </li>
          );
        })}</ol>
      </div>
    </div>
    {more && <p className="mt-1 text-right text-[12px] text-muted" aria-hidden="true">More to the right</p>}
    </>
  );
}

/** The same drawing, small enough for a card. */
export function MiniMap({ steps }: { steps: readonly Step[] }) {
  const { spots, width, height } = place(steps, SMALL);
  return (
    <div aria-hidden="true" className="relative" style={{ width, height }}>
      <Lines steps={steps} spots={spots} size={SMALL} width={width} height={height} />
      {spots.map(({ step, x, y }) => { const Icon = STEP_ICON[step.kind]; return <span key={step.id} className={`absolute grid place-items-center rounded-[11px] ring-1 ring-black/5 ${toneOf(step.kind).chip}`} style={{ left: x, top: y, width: SMALL.w, height: SMALL.h }}><Icon size={17} /></span>; })}
    </div>
  );
}

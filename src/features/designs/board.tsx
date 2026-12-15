"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Job } from "@/client/api";
import { FORMATS, type Layer, type Page, type Style } from "@/lib/design";
import { PageCanvas } from "./page-canvas";

interface Props { page: Page; style: Style; jobs: readonly Job[]; picked: string | null; onPick: (id: string | null) => void; onChange: (id: string, change: Partial<Layer>, group: string) => void; onRemove: (id: string) => void; onWrite: () => void }

const SNAP_PX = 6;
const SMALLEST = 24;
const NUDGE = 4;
type Corner = "nw" | "ne" | "sw" | "se" | "e";
const CORNERS: Corner[] = ["nw", "ne", "sw", "se", "e"];
const PLACE: Record<Corner, string> = { nw: "-top-2 -left-2 cursor-nwse-resize", ne: "-top-2 -right-2 cursor-nesw-resize", sw: "-bottom-2 -left-2 cursor-nesw-resize", se: "-right-2 -bottom-2 cursor-nwse-resize", e: "top-1/2 -right-2 -translate-y-1/2 cursor-ew-resize" };
const NAMES: Record<Layer["kind"], string> = { text: "Words", picture: "Picture", shape: "Shape" };

/** The page being edited. Press something to choose it, drag to move it, pull a corner to size it. */
export function Board({ page, style, jobs, picked, onPick, onChange, onRemove, onWrite }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const [w, h] = FORMATS[page.format].size;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watcher = new ResizeObserver(([entry]) => setScale(entry!.contentRect.width / w));
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [w]);

  const drag = (e: PointerEvent<HTMLElement>, layer: Layer, corner: Corner | null) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (picked !== layer.id) onPick(layer.id);
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    target.focus({ preventScroll: true });
    const start = { px: e.clientX, py: e.clientY };
    const group = `${corner ?? "move"}:${layer.id}:${e.timeStamp}`;
    const move = (ev: globalThis.PointerEvent) => {
      const [dx, dy] = [(ev.clientX - start.px) / scale, (ev.clientY - start.py) / scale];
      if (Math.hypot(ev.clientX - start.px, ev.clientY - start.py) < 3) return;
      if (!corner) {
        const snap = SNAP_PX / scale;
        let [x, y] = [layer.x + dx, layer.y + dy];
        const marks: { x?: number; y?: number } = {};
        for (const [at, line] of [[w / 2 - layer.w / 2, w / 2], [0, 0], [w - layer.w, w]] as const) if (Math.abs(x - at) < snap) { x = at; marks.x = line; }
        for (const [at, line] of [[h / 2 - layer.h / 2, h / 2], [0, 0], [h - layer.h, h]] as const) if (Math.abs(y - at) < snap) { y = at; marks.y = line; }
        setGuides(marks);
        onChange(layer.id, { x: Math.round(x), y: Math.round(y) }, group);
        return;
      }
      const west = corner.includes("w");
      const north = corner.startsWith("n");
      const nw = Math.max(SMALLEST, layer.w + (west ? -dx : dx));
      let nh = corner === "e" ? layer.h : Math.max(SMALLEST, layer.h + (north ? -dy : dy));
      const extra: Partial<Layer> = {};
      // Words keep their shape and grow or shrink. Their side handle only changes the width.
      if (layer.kind === "text" && corner !== "e") { const k = nw / layer.w; nh = Math.max(SMALLEST, layer.h * k); Object.assign(extra, { size: Math.max(8, Math.round(layer.size * k)) }); }
      onChange(layer.id, { ...extra, w: Math.round(nw), h: Math.round(nh), x: Math.round(west ? layer.x + layer.w - nw : layer.x), y: Math.round(north ? layer.y + layer.h - nh : layer.y) }, group);
    };
    const end = () => { setGuides({}); target.removeEventListener("pointermove", move); target.removeEventListener("pointerup", end); target.removeEventListener("pointercancel", end); };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", end);
    target.addEventListener("pointercancel", end);
  };

  const onKey = (e: KeyboardEvent, layer: Layer) => {
    if (e.target !== e.currentTarget) return;
    const by = e.shiftKey ? NUDGE * 6 : NUDGE;
    const step = ({ ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] } as Record<string, [number, number]>)[e.key];
    if (step) { e.preventDefault(); onChange(layer.id, { x: layer.x + step[0], y: layer.y + step[1] }, `nudge:${layer.id}`); }
    else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); onRemove(layer.id); }
    else if (e.key === "Enter" && layer.kind === "text") { e.preventDefault(); onPick(layer.id); onWrite(); }
    else if (e.key === "Escape") onPick(null);
  };

  return (
    <div ref={box} className="relative shadow-lift select-none" onPointerDown={(e) => { if (e.target === e.currentTarget) onPick(null); }}>
      <PageCanvas page={page} style={style} jobs={jobs} sharp label={`${page.name}, the page you are editing`} />
      <div className="absolute inset-0" onPointerDown={(e) => { if (e.target === e.currentTarget) onPick(null); }}>
        {scale > 0 && page.layers.map((l) => {
          const isPicked = l.id === picked;
          const isShade = l.kind === "shape" && l.shape === "shade";
          return (
            <div key={l.id} role="button" tabIndex={0} aria-pressed={isPicked} aria-label={l.kind === "text" ? `Words: ${l.text.slice(0, 60)}` : NAMES[l.kind]}
              onPointerDown={(e) => drag(e, l, null)} onFocus={(e) => { if (e.target === e.currentTarget && e.currentTarget.matches(":focus-visible") && !isPicked) onPick(l.id); }} onKeyDown={(e) => onKey(e, l)} onDoubleClick={() => { if (l.kind === "text") { onPick(l.id); onWrite(); } }}
              className={`absolute cursor-move outline-accent ${isPicked ? "z-10 touch-none outline-2" : "hover:outline-2 hover:outline-accent/50"} ${isShade && !isPicked ? "pointer-events-none" : ""}`}
              style={{ left: l.x * scale, top: l.y * scale, width: l.w * scale, height: l.h * scale, transform: l.turn ? `rotate(${l.turn}deg)` : undefined }}>
              {isPicked && CORNERS.map((c) => <span key={c} onPointerDown={(e) => drag(e, l, c)} className={`absolute size-4 touch-none rounded-full border-2 border-accent bg-surface ${PLACE[c]}`} aria-hidden="true" />)}
            </div>
          );
        })}
        {guides.x !== undefined && <span className="pointer-events-none absolute inset-y-0 z-20 w-px bg-violet" style={{ left: guides.x * scale }} />}
        {guides.y !== undefined && <span className="pointer-events-none absolute inset-x-0 z-20 h-px bg-violet" style={{ top: guides.y * scale }} />}
      </div>
    </div>
  );
}

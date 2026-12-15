"use client";

import { Undo2 } from "lucide-react";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type PointerEvent, type Ref } from "react";
import { fileUrl, type Asset } from "@/client/api";

export interface MaskHandle { /** A black and white picture the size of the original. White is what changes. */ read: () => Promise<Blob | null> }
interface Point { x: number; y: number }
interface Stroke { size: number; points: Point[] }

function draw(canvas: HTMLCanvasElement, strokes: Stroke[], paint: string, ground: string | null): void {
  const pen = canvas.getContext("2d")!;
  pen.clearRect(0, 0, canvas.width, canvas.height);
  if (ground) { pen.fillStyle = ground; pen.fillRect(0, 0, canvas.width, canvas.height); }
  pen.strokeStyle = paint;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  for (const stroke of strokes) {
    pen.lineWidth = stroke.size * canvas.width;
    pen.beginPath();
    stroke.points.forEach((p, i) => (i === 0 ? pen.moveTo(p.x * canvas.width, p.y * canvas.height) : pen.lineTo(p.x * canvas.width, p.y * canvas.height)));
    // A single tap still leaves a dot.
    if (stroke.points.length === 1) pen.lineTo(stroke.points[0]!.x * canvas.width + 0.1, stroke.points[0]!.y * canvas.height);
    pen.stroke();
  }
}

/** Brush over the part of a picture that should change. */
export function MaskPainter({ asset, ref, onChange }: { asset: Asset; ref: Ref<MaskHandle>; onChange: (painted: boolean) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [size, setSize] = useState(0.08);
  const drawing = useRef(false);
  const [width, height] = [asset.width ?? 1024, asset.height ?? 1024];

  useEffect(() => { if (canvas.current) draw(canvas.current, strokes, "rgb(37 99 235)", null); onChange(strokes.length > 0); }, [strokes, onChange]);

  useImperativeHandle(ref, () => ({
    read: () => new Promise((resolve) => {
      if (strokes.length === 0) return resolve(null);
      const full = document.createElement("canvas");
      full.width = width;
      full.height = height;
      draw(full, strokes, "#fff", "#000");
      full.toBlob(resolve, "image/png");
    }),
  }), [strokes, width, height]);

  const at = useCallback((e: PointerEvent): Point => { const box = canvas.current!.getBoundingClientRect(); return { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height }; }, []);
  const start = (e: PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; setStrokes((list) => [...list, { size, points: [at(e)] }]); };
  const move = (e: PointerEvent) => { if (drawing.current) { const p = at(e); setStrokes((list) => [...list.slice(0, -1), { ...list.at(-1)!, points: [...list.at(-1)!.points, p] }]); } };
  const stop = () => { drawing.current = false; };

  return (
    <div className="flex w-full flex-col items-center gap-4">
      <div className="relative w-fit overflow-hidden rounded-xl shadow-lift">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fileUrl(asset.id, 1200)} alt={asset.title} className="block max-h-[62dvh] max-w-full select-none" draggable={false} />
        <canvas ref={canvas} width={Math.min(1200, width)} height={Math.round(Math.min(1200, width) * (height / width))} onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} role="img" aria-label="Brush over the part to change" className="absolute inset-0 size-full cursor-crosshair touch-none opacity-55" />
      </div>
      <div className="flex flex-wrap items-center gap-4 rounded-full bg-surface py-1.5 pr-2 pl-5 shadow-rest">
        <label className="flex items-center gap-3 text-sm font-medium">Brush<input type="range" min={0.02} max={0.25} step={0.01} value={size} onChange={(e) => setSize(Number(e.target.value))} className="w-32 accent-accent" /></label>
        <button type="button" onClick={() => setStrokes((list) => list.slice(0, -1))} disabled={strokes.length === 0} className="btn btn-quiet btn-small"><Undo2 size={16} />Undo</button>
      </div>
    </div>
  );
}

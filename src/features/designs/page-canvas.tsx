"use client";

import { useEffect, useRef, useState } from "react";
import type { Job } from "@/client/api";
import { FORMATS, type Page, type Style } from "@/lib/design";
import { drawPage } from "./draw";
import { fontsReady } from "./fonts";
import { finder, loadPicture, pictureIds } from "./pictures";

const NO_JOBS: Job[] = [];

/** A page of a design, drawn to fill the width it is given. */
export function PageCanvas({ page, style, jobs = NO_JOBS, sharp = false, label }: { page: Page; style: Style; jobs?: readonly Job[]; sharp?: boolean; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const [w, h] = FORMATS[page.format].size;

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const watcher = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width)));
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);

  useEffect(() => {
    const el = canvas.current;
    if (!el || width === 0) return;
    let live = true;
    const size = sharp ? 1200 : 640;
    const paint = () => {
      const pen = live ? el.getContext("2d") : null;
      if (!pen) return;
      const scale = Math.min(1.5, (width * Math.min(2, window.devicePixelRatio)) / w);
      const [pw, ph] = [Math.round(w * scale), Math.round(h * scale)];
      if (el.width !== pw || el.height !== ph) { el.width = pw; el.height = ph; }
      pen.setTransform(pw / w, 0, 0, ph / h, 0, 0);
      drawPage(pen, page, style, finder(page, style, jobs, size), true);
    };
    paint();
    void fontsReady(style.fonts).then(paint);
    for (const id of pictureIds(page, style, jobs)) void loadPicture(id, size).then(paint).catch(() => undefined);
    return () => { live = false; };
  }, [page, style, jobs, width, sharp, w, h]);

  return <canvas ref={canvas} role="img" aria-label={label} className="block w-full" style={{ aspectRatio: `${w} / ${h}` }} />;
}

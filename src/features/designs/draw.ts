import { colorFor, FORMATS, type Layer, type Page, type Paint, type PictureLayer, type ShapeLayer, type Style, type TextLayer } from "@/lib/design";
import { FAMILY } from "./fonts";

type Pen = CanvasRenderingContext2D;
/** The picture for a layer: loaded, on its way ("waiting"), or none. */
export type Find = (layer: PictureLayer) => HTMLImageElement | "waiting" | null;

const SMALLEST = 0.35;
const EACH_LETTER = /[぀-ヿ㐀-鿿가-힯]/;
const RIGHT_TO_LEFT = /[֐-ࣿ]/;

interface Line { text: string; lead: boolean; width: number }
interface Fitted { size: number; lines: Line[]; high: number }

const fontOf = (l: TextLayer, style: Style, size: number, lead: boolean): string => `${lead ? 600 : l.weight} ${size}px ${FAMILY[style.fonts][lead || l.font === "display" ? "display" : "body"]}`;

function wrap(pen: Pen, text: string, width: number): { lines: string[]; fits: boolean } {
  const lines: string[] = [];
  let fits = true;
  let line = "";
  for (const word of text.split(EACH_LETTER.test(text) ? /(?=.)/u : /(?<=\s)/)) {
    const next = line + word;
    if (line && pen.measureText(next.trimEnd()).width > width) { lines.push(line.trimEnd()); line = word.trimStart(); } else line = next;
    if (pen.measureText(line.trimEnd()).width > width) fits = false;
  }
  lines.push(line.trimEnd());
  return { lines, fits };
}

function useFont(pen: Pen, l: TextLayer, style: Style, size: number, lead: boolean): void {
  pen.font = fontOf(l, style, size, lead);
  pen.letterSpacing = l.font === "display" && !lead && style.fonts !== "loud" ? `${(-size * 0.02).toFixed(2)}px` : "0px";
}

/** Sets words as large as asked, or smaller when they would not fit their box. */
function fit(pen: Pen, l: TextLayer, style: Style): Fitted {
  const width = Math.max(10, l.w - 2 * (l.pad ?? 0));
  const text = l.caps ? l.text.toLocaleUpperCase() : l.text;
  let made: Fitted = { size: l.size, lines: [], high: 0 };
  for (let size = l.size; size >= l.size * SMALLEST; size *= 0.95) {
    let fits = true;
    const lines = text.split("\n").flatMap((part, i): Line[] => {
      const lead = l.lead === true && i === 0;
      useFont(pen, l, style, size, lead);
      const wrapped = wrap(pen, part, width);
      if (!wrapped.fits) fits = false;
      return wrapped.lines.map((t) => ({ text: t, lead, width: pen.measureText(t).width }));
    });
    made = { size, lines, high: lines.length * size * l.leading };
    if (fits && made.high <= l.h * 1.02) break;
  }
  return made;
}

function drawText(pen: Pen, l: TextLayer, style: Style): void {
  const { size, lines, high } = fit(pen, l, style);
  const pad = l.pad ?? 0;
  if (l.fill) { pen.fillStyle = colorFor(l.fill, style); pen.beginPath(); pen.roundRect(l.x, l.y, l.w, l.h, Math.min(l.radius ?? 0, l.h / 2, l.w / 2)); pen.fill(); }
  const isRtl = RIGHT_TO_LEFT.test(l.text);
  const align = isRtl && l.align === "left" ? "right" : l.align;
  const step = size * l.leading;
  const top = l.valign === "top" ? l.y : l.valign === "middle" ? l.y + (l.h - high) / 2 : l.y + l.h - high;
  pen.direction = isRtl ? "rtl" : "ltr";
  // A line is placed by its left edge, or by its right edge for Arabic and Hebrew.
  pen.textAlign = isRtl ? "right" : "left";
  pen.textBaseline = "alphabetic";
  pen.fillStyle = colorFor(l.color, style);
  for (const [i, line] of lines.entries()) {
    useFont(pen, l, style, size, line.lead);
    const box = pen.measureText("Hg");
    const [up, down] = [box.fontBoundingBoxAscent, box.fontBoundingBoxDescent];
    const x = align === "left" ? l.x + pad : align === "center" ? l.x + (l.w - line.width) / 2 : l.x + l.w - pad - line.width;
    pen.fillText(line.text, isRtl ? x + line.width : x, top + step * i + (step - up - down) / 2 + up);
  }
  pen.letterSpacing = "0px";
}

function drawPicture(pen: Pen, l: PictureLayer, style: Style, find: Find, forScreen: boolean): void {
  const found = find(l);
  if (found instanceof HTMLImageElement) {
    const [iw, ih] = [found.naturalWidth || 1, found.naturalHeight || 1];
    const k = l.fit === "cover" ? Math.max(l.w / iw, l.h / ih) : Math.min(l.w / iw, l.h / ih);
    const [w, h] = [iw * k, ih * k];
    pen.save();
    pen.beginPath();
    pen.roundRect(l.x, l.y, l.w, l.h, Math.min(l.radius, l.w / 2, l.h / 2));
    pen.clip();
    pen.drawImage(found, l.x + (l.w - w) * l.focusX, l.y + (l.h - h) * l.focusY, w, h);
    pen.restore();
    return;
  }
  if (l.role === "logo") return;
  pen.save();
  pen.beginPath();
  pen.roundRect(l.x, l.y, l.w, l.h, Math.min(l.radius, l.w / 2, l.h / 2));
  pen.clip();
  const wash = pen.createLinearGradient(l.x, l.y, l.x + l.w, l.y + l.h);
  wash.addColorStop(0, "#d9e0ea");
  wash.addColorStop(1, "#c2ccda");
  pen.fillStyle = wash;
  pen.fillRect(l.x, l.y, l.w, l.h);
  if (forScreen) {
    const s = Math.min(l.w, l.h) * 0.16;
    const [x, y] = [l.x + l.w / 2 - s / 2, l.y + l.h / 2 - s / 2];
    pen.strokeStyle = "#8794a8"; pen.lineWidth = s * 0.06; pen.lineJoin = "round";
    pen.beginPath(); pen.roundRect(x, y, s, s, s * 0.16); pen.stroke();
    pen.beginPath(); pen.arc(x + s * 0.33, y + s * 0.34, s * 0.09, 0, Math.PI * 2); pen.stroke();
    pen.beginPath(); pen.moveTo(x + s * 0.02, y + s * 0.86); pen.lineTo(x + s * 0.4, y + s * 0.54); pen.lineTo(x + s * 0.62, y + s * 0.74); pen.lineTo(x + s * 0.78, y + s * 0.6); pen.lineTo(x + s * 0.98, y + s * 0.8); pen.stroke();
  }
  pen.restore();
}

function drawShape(pen: Pen, l: ShapeLayer, style: Style): void {
  const color = colorFor(l.color, style);
  if (l.shape === "shade") {
    const fade = pen.createLinearGradient(0, l.y, 0, l.y + l.h);
    fade.addColorStop(0, `${color}00`); fade.addColorStop(0.55, `${color}b0`); fade.addColorStop(1, color);
    pen.fillStyle = fade;
  } else pen.fillStyle = color;
  pen.beginPath();
  if (l.shape === "circle") pen.ellipse(l.x + l.w / 2, l.y + l.h / 2, l.w / 2, l.h / 2, 0, 0, Math.PI * 2);
  else pen.roundRect(l.x, l.y, l.w, l.h, Math.min(l.radius, l.w / 2, l.h / 2));
  pen.fill();
}

function drawLayer(pen: Pen, l: Layer, style: Style, find: Find, forScreen: boolean): void {
  pen.save();
  if (l.opacity !== undefined) pen.globalAlpha = l.opacity;
  if (l.turn) { pen.translate(l.x + l.w / 2, l.y + l.h / 2); pen.rotate((l.turn * Math.PI) / 180); pen.translate(-l.x - l.w / 2, -l.y - l.h / 2); }
  if (l.kind === "text") drawText(pen, l, style);
  else if (l.kind === "picture") drawPicture(pen, l, style, find, forScreen);
  else drawShape(pen, l, style);
  pen.restore();
}

/** Draws a page in its own pixels. The only place a page is ever drawn, so the screen and the file always match. */
export function drawPage(pen: Pen, page: Page, style: Style, find: Find, forScreen: boolean): void {
  const [w, h] = FORMATS[page.format].size;
  pen.fillStyle = colorFor(page.background as Paint, style);
  pen.fillRect(0, 0, w, h);
  for (const layer of page.layers) drawLayer(pen, layer, style, find, forScreen);
}

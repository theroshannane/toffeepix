import { copyOf, FORMATS, pictureOf, type Copy, type FormatId, type Layer, type Page, type Paint, type PictureLayer, type ShapeLayer, type Style, type TextLayer } from "./design";

/** Arrangements of words and picture that work on any page shape. */
export const LAYOUTS = {
  cover: { name: "Full picture", picture: true, about: "Picture fills the page, words over its lower part" },
  split: { name: "Half and half", picture: true, about: "Picture on one half, words on the other" },
  frame: { name: "Framed", picture: true, about: "Picture with a margin, words beneath" },
  card: { name: "Card", picture: true, about: "Picture fills the page, words on a card" },
  poster: { name: "Big words", picture: true, about: "Very large words on colour, picture below" },
  offer: { name: "Offer", picture: true, about: "A big number or price beside the product" },
  statement: { name: "Words only", picture: false, about: "One strong line on colour" },
  list: { name: "List", picture: false, about: "A heading and up to four points" },
} as const;
export type LayoutId = keyof typeof LAYOUTS;
export const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[];

interface Sheet { w: number; h: number; /** Margin. */ m: number; /** One unit, so type looks the same size on every shape. */ u: number; wide: boolean; tall: boolean; logo: boolean }
interface Made { background: Paint; layers: Layer[] }

const uid = (): string => crypto.randomUUID().slice(0, 8);

function sheetOf(format: FormatId, style: Pick<Style, "logoId">): Sheet {
  const [w, h] = FORMATS[format].size;
  const short = Math.min(w, h);
  return { w, h, m: Math.round(short * 0.08), u: short / 1080, wide: w / h > 1.2, tall: h / w > 1.5, logo: style.logoId !== null };
}

type Words = Partial<TextLayer> & Pick<TextLayer, "text" | "x" | "y" | "w" | "h">;
const words = (over: Words): TextLayer => ({ kind: "text", id: uid(), font: "body", size: 32, weight: 400, color: "ink", align: "left", valign: "top", leading: 1.35, ...over });
const picture = (x: number, y: number, w: number, h: number, radius = 0, fit: PictureLayer["fit"] = "cover"): PictureLayer => ({ kind: "picture", id: uid(), role: "picture", x, y, w, h, assetId: null, fit, radius, focusX: 0.5, focusY: 0.5 });
const shape = (over: Partial<ShapeLayer> & Pick<ShapeLayer, "x" | "y" | "w" | "h">): ShapeLayer => ({ kind: "shape", id: uid(), role: "panel", shape: "box", color: "accent", radius: 0, ...over });

/** Short headlines are set larger. */
const headSize = (text: string, u: number, big = 1): number => Math.round((text.length < 22 ? 112 : text.length < 42 ? 92 : text.length < 70 ? 74 : 60) * u * big);
/** Roughly how many lines some words will take. */
const lines = (text: string, size: number, width: number, wide = 0.54): number => text.split("\n").reduce((n, part) => n + Math.max(1, Math.ceil((part.length * size * wide) / width)), 0);

interface Piece { role: TextLayer["role"]; text: string; size: number; height: number; gap: number; over?: Partial<TextLayer> }

/** The words of a page, one under another, as big as the space allows. */
function stack(copy: Copy, s: Sheet, box: { x: number; y: number; w: number; h: number }, look: { color: Paint; kicker: Paint; button: Paint; buttonText: Paint; align?: TextLayer["align"]; from?: "top" | "middle" | "bottom"; big?: number }): Layer[] {
  const { u } = s;
  const align = look.align ?? "left";
  const head = headSize(copy.headline, u, look.big);
  const pieces: Piece[] = [];
  if (copy.kicker) pieces.push({ role: "kicker", text: copy.kicker, size: Math.round(31 * u), height: Math.round(48 * u), gap: Math.round(14 * u), over: { weight: 600, color: look.kicker, leading: 1.3 } });
  if (copy.headline) pieces.push({ role: "headline", text: copy.headline, size: head, height: Math.round(lines(copy.headline, head, box.w) * head * 1.1), gap: Math.round(22 * u), over: { font: "display", weight: 600, leading: 1.06 } });
  if (copy.body) { const size = Math.round(36 * u); pieces.push({ role: "body", text: copy.body, size, height: Math.round(lines(copy.body, size, box.w, 0.5) * size * 1.42), gap: Math.round(30 * u), over: { leading: 1.4 } }); }
  if (copy.cta) pieces.push({ role: "cta", text: copy.cta, size: Math.round(32 * u), height: Math.round(78 * u), gap: 0, over: { weight: 600, color: look.buttonText, fill: look.button, radius: Math.round(39 * u), pad: Math.round(34 * u), valign: "middle", align: "center" } });
  if (pieces.length === 0) return [];
  const gaps = pieces.slice(0, -1).reduce((n, p) => n + p.gap, 0);
  const wanted = pieces.reduce((n, p) => n + p.height, 0);
  // Too much for the space: everything but the button gives way evenly.
  const fixed = pieces.filter((p) => p.role === "cta" || p.role === "kicker").reduce((n, p) => n + p.height, 0);
  const squeeze = Math.min(1, Math.max(0.3, (box.h - gaps - fixed) / Math.max(1, wanted - fixed)));
  const eased = pieces.map((p) => (p.role === "cta" || p.role === "kicker" ? p : { ...p, height: Math.round(p.height * squeeze) }));
  const full = eased.reduce((n, p) => n + p.height, 0) + gaps;
  const k = Math.min(1, box.h / full);
  const sized = k < 1 ? eased.map((p) => ({ ...p, size: Math.floor(p.size * k), height: Math.floor(p.height * k), gap: Math.floor(p.gap * k) })) : eased;
  const total = Math.min(full, box.h);
  let y = look.from === "bottom" ? box.y + box.h - total : look.from === "middle" ? box.y + (box.h - total) / 2 : box.y;
  return sized.map((p) => {
    const button = p.role === "cta";
    const width = button ? Math.min(box.w, Math.round(p.text.length * p.size * 0.56 + 2 * 34 * u)) : box.w;
    const x = !button || align === "left" ? box.x : align === "center" ? box.x + (box.w - width) / 2 : box.x + box.w - width;
    const layer = words({ role: p.role, text: p.text, x: Math.round(x), y: Math.round(y), w: width, h: p.height, size: p.size, color: look.color, align, ...p.over });
    y += p.height + p.gap;
    return layer;
  });
}

const logo = (s: Sheet, x: number, y: number): Layer[] => (s.logo ? [{ kind: "picture", id: uid(), role: "logo", x, y, w: Math.round(190 * s.u), h: Math.round(84 * s.u), assetId: null, fit: "contain", radius: 0, focusX: 1, focusY: 0.5 }] : []);
const topRight = (s: Sheet): Layer[] => logo(s, s.w - s.m - Math.round(190 * s.u), s.m);

const onDark = { color: "white", kicker: "white", button: "white", buttonText: "black" } as const;
const onPaper = { color: "ink", kicker: "accent", button: "accent", buttonText: "on-accent" } as const;
const onAccent = { color: "on-accent", kicker: "on-accent", button: "on-accent", buttonText: "accent" } as const;

const BUILD: Record<LayoutId, (copy: Copy, s: Sheet) => Made> = {
  cover: (copy, s) => {
    const shade = Math.round(s.h * (s.wide ? 0.85 : 0.72));
    const width = s.wide ? s.w * 0.58 : s.w - 2 * s.m;
    const foot = s.tall ? s.m * 2.4 : s.m;
    return { background: "black", layers: [picture(0, 0, s.w, s.h), shape({ shape: "shade", color: "black", x: 0, y: s.h - shade, w: s.w, h: shade, opacity: 0.86 }), ...stack(copy, s, { x: s.m, y: s.h * 0.32, w: width, h: s.h * 0.68 - foot }, { ...onDark, from: "bottom" }), ...topRight(s)] };
  },
  split: (copy, s) => {
    if (s.wide) { const half = Math.round(s.w * 0.5); return { background: "paper", layers: [picture(half, 0, s.w - half, s.h), ...stack(copy, s, { x: s.m, y: s.m, w: half - 2 * s.m, h: s.h - 2 * s.m }, { ...onPaper, from: "middle", big: 0.86 }), ...logo(s, s.m, s.m)] }; }
    const cut = Math.round(s.h * (s.tall ? 0.56 : 0.52));
    return { background: "paper", layers: [picture(0, 0, s.w, cut), ...stack(copy, s, { x: s.m, y: cut + s.m * 0.8, w: s.w - 2 * s.m, h: s.h - cut - s.m * 1.7 }, { ...onPaper, from: "middle", big: 0.8 }), ...topRight(s)] };
  },
  frame: (copy, s) => {
    const radius = Math.round(34 * s.u);
    if (s.wide) { const size = s.h - 2 * s.m; const x = s.w - s.m - size * 1.05; return { background: "soft", layers: [picture(Math.round(x), s.m, Math.round(size * 1.05), size, radius), ...stack(copy, s, { x: s.m, y: s.m, w: x - 2 * s.m, h: size }, { ...onPaper, from: "bottom", big: 0.82 }), ...logo(s, s.m, s.m)] }; }
    const high = Math.round(s.h * (s.tall ? 0.58 : 0.53));
    return { background: "soft", layers: [picture(s.m, s.m, s.w - 2 * s.m, high, radius), ...stack(copy, s, { x: s.m, y: s.m * 1.8 + high, w: s.w - 2 * s.m, h: s.h - high - s.m * 2.7 }, { ...onPaper, from: "top", big: 0.76 })] };
  },
  card: (copy, s) => {
    const inner = Math.round(52 * s.u);
    const [w, h] = s.wide ? [Math.round(s.w * 0.46), s.h - 2 * s.m] : [s.w - 2 * s.m, Math.round(s.h * (s.tall ? 0.36 : 0.44))];
    const [x, y] = [s.m, s.h - s.m * (s.tall ? 2 : 1) - h];
    return { background: "soft", layers: [picture(0, 0, s.w, s.h), shape({ color: "paper", x, y, w, h, radius: Math.round(40 * s.u) }), ...stack(copy, s, { x: x + inner, y: y + inner, w: w - 2 * inner, h: h - 2 * inner }, { ...onPaper, from: "middle", big: 0.72 }), ...topRight(s)] };
  },
  poster: (copy, s) => {
    if (s.wide) { const cut = Math.round(s.w * 0.56); return { background: "accent", layers: [picture(cut, s.m, s.w - cut - s.m, s.h - 2 * s.m, Math.round(28 * s.u)), ...stack(copy, s, { x: s.m, y: s.m, w: cut - 2 * s.m, h: s.h - 2 * s.m }, { ...onAccent, from: "bottom", big: 1.15 }), ...logo(s, s.m, s.m)] }; }
    const cut = Math.round(s.h * (s.tall ? 0.46 : 0.5));
    return { background: "accent", layers: [...stack(copy, s, { x: s.m, y: s.m * (s.tall ? 2 : 1), w: s.w - 2 * s.m, h: cut - s.m * (s.tall ? 2.8 : 1.7) }, { ...onAccent, from: "top", big: 1.1 }), picture(s.m, cut, s.w - 2 * s.m, s.h - cut - s.m, Math.round(28 * s.u))] };
  },
  offer: (copy, s) => {
    const size = Math.round(Math.min(s.w, s.h) * (s.wide ? 0.78 : s.tall ? 0.72 : 0.5));
    const [x, y] = s.wide ? [s.w - s.m - size, (s.h - size) / 2] : [(s.w - size) / 2, s.m * (s.tall ? 2 : 1)];
    const text = s.wide ? { x: s.m, y: s.m, w: x - 2 * s.m, h: s.h - 2 * s.m } : { x: s.m, y: y + size + s.m * 0.6, w: s.w - 2 * s.m, h: s.h - y - size - s.m * 1.6 };
    const number = copy.number ? Math.round(Math.min(150 * s.u, text.h * 0.34)) : 0;
    const align = s.wide ? "left" : "center";
    return {
      background: "soft",
      layers: [shape({ shape: "circle", color: "paper", x, y, w: size, h: size }), picture(Math.round(x + size * 0.12), Math.round(y + size * 0.12), Math.round(size * 0.76), Math.round(size * 0.76), Math.round(size * 0.38)),
        ...(copy.number ? [words({ role: "number", text: copy.number, font: "display", weight: 600, size: number, color: "accent", align, valign: "middle", leading: 1, x: text.x, y: text.y, w: text.w, h: Math.round(number * 1.15) })] : []),
        ...stack(copy, s, { x: text.x, y: text.y + number * 1.25, w: text.w, h: text.h - number * 1.25 }, { ...onPaper, align, from: s.wide ? "top" : "middle", big: copy.number ? 0.6 : 0.8 }), ...logo(s, s.m, s.m)],
    };
  },
  statement: (copy, s) => ({ background: "accent", layers: [...stack(copy, s, { x: s.m, y: s.m, w: s.wide ? s.w * 0.78 : s.w - 2 * s.m, h: s.h - 2 * s.m - (s.logo ? 110 * s.u : 0) }, { ...onAccent, from: "middle", big: s.tall ? 1.35 : 1.25 }), ...logo(s, s.m, s.h - s.m - Math.round(84 * s.u))] }),
  list: (copy, s) => {
    const points = (copy.points.length > 0 ? copy.points : copy.body.split(/(?<=[.!?])\s+/).filter(Boolean).map((title) => ({ title, text: "" }))).slice(0, 4);
    const top = s.tall ? s.m * 2 : s.m;
    const head = Math.round((s.wide ? s.h - 2 * s.m : s.h * 0.3));
    const heading = stack({ ...copy, body: "", cta: "" }, s, { x: s.m, y: top, w: s.wide ? s.w * 0.36 : s.w - 2 * s.m, h: head }, { ...onPaper, from: "top", big: s.wide ? 0.82 : 0.78 });
    const under = heading.reduce((low, l) => Math.max(low, l.y + l.h), top);
    const area = s.wide ? { x: s.w * 0.36 + 2.2 * s.m, y: s.m, w: s.w * 0.64 - 3.2 * s.m, h: s.h - 2 * s.m } : { x: s.m, y: under + s.m * 0.7, w: s.w - 2 * s.m, h: s.h - under - s.m * (s.tall ? 2.7 : 1.7) };
    const dot = Math.round(70 * s.u);
    const step = Math.min(area.h / Math.max(1, points.length), 250 * s.u);
    const start = area.y + (s.wide ? (area.h - step * points.length) / 2 : 0);
    const rows = points.flatMap((p, i): Layer[] => {
      const y = Math.round(start + step * i);
      return [
        words({ text: String(i + 1), x: area.x, y, w: dot, h: dot, size: Math.round(34 * s.u), font: "display", weight: 600, color: "on-accent", fill: "accent", radius: dot / 2, align: "center", valign: "middle", leading: 1 }),
        words({ role: "point", text: p.text ? `${p.title}\n${p.text}` : p.title, lead: true, x: Math.round(area.x + dot * 1.4), y, w: Math.round(area.w - dot * 1.4), h: Math.round(step - 24 * s.u), size: Math.round(36 * s.u), leading: 1.34, valign: "top" }),
      ];
    });
    const button = copy.cta ? stack({ kicker: "", headline: "", body: "", number: "", points: [], cta: copy.cta }, s, { x: s.m, y: s.h - s.m - 78 * s.u, w: s.w * 0.4, h: 78 * s.u }, onPaper) : [];
    return { background: "soft", layers: [...heading, ...rows, ...(s.wide || s.tall ? button : []), ...(s.wide ? [] : topRight(s))] };
  },
};

export const isLayout = (id: string): id is LayoutId => Object.hasOwn(LAYOUTS, id);

/** Puts words on a page. */
export function compose(layout: LayoutId, copy: Copy, format: FormatId, style: Pick<Style, "logoId">): Made {
  const made = BUILD[layout](copy, sheetOf(format, style));
  const tidy = (n: number) => Math.round(n);
  return { ...made, layers: made.layers.map((l) => ({ ...l, x: tidy(l.x), y: tidy(l.y), w: tidy(l.w), h: Math.max(8, tidy(l.h)) })) };
}

/** The same words and picture, arranged another way or on another shape of page. Anything added by hand stays. */
export function rearrange(page: Page, style: Style, change: { layout?: LayoutId; format?: FormatId; copy?: Partial<Copy> }): Page {
  const layout = change.layout ?? (isLayout(page.layout) ? page.layout : "cover");
  const format = change.format ?? page.format;
  const made = compose(layout, { ...copyOf(page), ...change.copy }, format, style);
  const before = pictureOf(page);
  const [[ow, oh], [nw, nh]] = [FORMATS[page.format].size, FORMATS[format].size];
  const own = page.layers.filter((l) => !l.role && !(l.kind === "text" && /^\d$/.test(l.text))).map((l) => ({ ...l, x: Math.round((l.x * nw) / ow), y: Math.round((l.y * nh) / oh) }));
  const layers = made.layers.map((l) => (l.kind === "picture" && l.role === "picture" && before ? { ...l, assetId: before.assetId, focusX: before.focusX, focusY: before.focusY } : l));
  return { ...page, layout, format, background: made.background, layers: [...layers, ...own] };
}

export function newPage(format: FormatId, style: Style, layout: LayoutId, copy: Copy, name: string, picturePrompt = ""): Page {
  return { id: uid(), name, format, layout, picturePrompt, ...compose(layout, copy, format, style) };
}

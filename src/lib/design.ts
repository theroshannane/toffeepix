import type { Aspect } from "./models";

/** Posts, posters and slides whose words and pictures stay editable. Measures are in the page's own pixels. */

export const FORMATS = {
  square: { name: "Square post", size: [1080, 1080], aspect: "1:1" },
  portrait: { name: "Portrait post", size: [1080, 1350], aspect: "4:5" },
  story: { name: "Story", size: [1080, 1920], aspect: "9:16" },
  banner: { name: "Banner", size: [1600, 900], aspect: "16:9" },
  slide: { name: "Slides", size: [1920, 1080], aspect: "16:9" },
  poster: { name: "Poster or leaflet", size: [1588, 2246], aspect: "4:5" },
} as const satisfies Record<string, { name: string; size: [number, number]; aspect: Aspect }>;
export type FormatId = keyof typeof FORMATS;
export const FORMAT_IDS = Object.keys(FORMATS) as FormatId[];

export const FONTS = {
  clean: { name: "Clean", note: "Poppins and Inter" },
  editorial: { name: "Editorial", note: "Fraunces and Inter" },
  loud: { name: "Loud", note: "Anton and Inter" },
  classic: { name: "Classic", note: "Playfair Display and Lora" },
  round: { name: "Round", note: "Baloo 2 and Mukta, for Hindi and Marathi too" },
  technical: { name: "Technical", note: "Space Grotesk and Inter" },
} as const;
export type FontId = keyof typeof FONTS;
export const FONT_IDS = Object.keys(FONTS) as FontId[];

/** Colours by the job they do, so a whole set can change colour at once. */
export interface Palette { paper: string; ink: string; accent: string; soft: string }
export type Swatch = keyof Palette;
export const SWATCHES: { id: Swatch; name: string }[] = [{ id: "paper", name: "Background" }, { id: "ink", name: "Words" }, { id: "accent", name: "Main" }, { id: "soft", name: "Pale" }];
export interface Style { fonts: FontId; colors: Palette; logoId: string | null }

export const PALETTES: { name: string; colors: Palette }[] = [
  { name: "Cobalt", colors: { paper: "#ffffff", ink: "#111827", accent: "#2563eb", soft: "#e8f0ff" } },
  { name: "Terracotta", colors: { paper: "#fbf6ef", ink: "#2b1d16", accent: "#c2512f", soft: "#f3e1d3" } },
  { name: "Forest", colors: { paper: "#f7f8f3", ink: "#17251b", accent: "#2f6b45", soft: "#dfeadb" } },
  { name: "Plum", colors: { paper: "#fdf9fc", ink: "#291427", accent: "#86286b", soft: "#f3dfee" } },
  { name: "Saffron", colors: { paper: "#fffaf0", ink: "#2a2108", accent: "#e39a09", soft: "#fdeac2" } },
  { name: "Night", colors: { paper: "#10131c", ink: "#f4f6fb", accent: "#7ea6ff", soft: "#1d2333" } },
];
export const FIRST_STYLE: Style = { fonts: "clean", colors: PALETTES[0]!.colors, logoId: null };

/** "on-accent" is whichever of black and white reads best on the main colour. */
export type Paint = Swatch | "white" | "black" | "on-accent" | `#${string}`;
export type Role = "kicker" | "headline" | "body" | "cta" | "number" | "point" | "picture" | "logo" | "panel";

interface Base { id: string; role?: Role; x: number; y: number; w: number; h: number; turn?: number; opacity?: number }
export interface TextLayer extends Base {
  kind: "text"; text: string; font: "display" | "body"; size: number; weight: number; color: Paint; align: "left" | "center" | "right"; valign: "top" | "middle" | "bottom"; leading: number;
  caps?: boolean; /** A plate behind the words. */ fill?: Paint; pad?: number; radius?: number; /** The first line stands out. */ lead?: boolean;
}
export interface PictureLayer extends Base { kind: "picture"; assetId: string | null; fit: "cover" | "contain"; radius: number; /** The part that stays in view, from 0 to 1. */ focusX: number; focusY: number }
export interface ShapeLayer extends Base { kind: "shape"; shape: "box" | "circle" | "shade"; color: Paint; radius: number }
export type Layer = TextLayer | PictureLayer | ShapeLayer;

export interface Page { id: string; name: string; format: FormatId; layout: string; background: Paint; picturePrompt: string; layers: Layer[] }
export interface DesignSet { brief: string; style: Style; brandId: string | null; productId: string | null; lookId: string | null; pages: Page[] }
export const MAX_PAGES = 40;
export const MAX_LAYERS = 60;

/** The words on a page, whatever its layout. */
export interface Copy { kicker: string; headline: string; body: string; cta: string; number: string; points: { title: string; text: string }[] }
export const NO_COPY: Copy = { kicker: "", headline: "", body: "", cta: "", number: "", points: [] };

const channel = (hex: string, i: number) => { const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export const brightness = (hex: string): number => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
const DARK = "#111827";

export function colorFor(paint: Paint, { colors }: Pick<Style, "colors">): string {
  if (paint === "white") return "#ffffff";
  if (paint === "black") return DARK;
  if (paint === "on-accent") { const bg = brightness(colors.accent); return (1.05) / (bg + 0.05) >= (bg + 0.05) / (brightness(DARK) + 0.05) ? "#ffffff" : DARK; }
  return paint.startsWith("#") ? paint : colors[paint as Swatch];
}

/** A palette from a brand's own colours: the strongest leads, and the rest fill in around it. */
export function paletteFrom(colors: readonly string[]): Palette | null {
  const usable = colors.filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  if (usable.length === 0) return null;
  const strength = (hex: string) => { const [r, g, b] = [0, 1, 2].map((i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)) as [number, number, number]; return Math.max(r, g, b) - Math.min(r, g, b); };
  const accent = usable.reduce((best, c) => (strength(c) > strength(best) ? c : best));
  const others = usable.filter((c) => c !== accent);
  const ink = others.filter((c) => brightness(c) < 0.12).sort((a, b) => brightness(a) - brightness(b))[0] ?? DARK;
  const pale = others.filter((c) => brightness(c) > 0.7).sort((a, b) => brightness(b) - brightness(a));
  const mix = (hex: string, share: number) => `#${[0, 1, 2].map((i) => Math.round(255 - (255 - parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)) * share).toString(16).padStart(2, "0")).join("")}`;
  return { paper: pale[0] ?? "#ffffff", ink, accent, soft: pale[1] ?? mix(accent, 0.13) };
}

/** The words already on a page. */
export function copyOf(page: Pick<Page, "layers">): Copy {
  const say = (role: Role) => page.layers.find((l): l is TextLayer => l.kind === "text" && l.role === role)?.text ?? "";
  const points = page.layers.filter((l): l is TextLayer => l.kind === "text" && l.role === "point").map((l) => { const [title = "", ...rest] = l.text.split("\n"); return { title, text: rest.join("\n") }; });
  return { kicker: say("kicker"), headline: say("headline"), body: say("body"), cta: say("cta"), number: say("number"), points };
}
export const pictureOf = (page: Pick<Page, "layers">): PictureLayer | undefined => page.layers.find((l): l is PictureLayer => l.kind === "picture" && l.role === "picture");

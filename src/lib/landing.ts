import { billedMegapixels, creditsToReserve, findModel, SIZES, type Aspect } from "./models";
import { PACKS, PLANS, type PlanId } from "./plans";

/** The studio area a landing page belongs to, used to group the tools hub. */
export type LandingCategory = "image" | "video" | "audio" | "3d" | "models" | "guides";

export interface LandingSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LandingFaq {
  q: string;
  a: string;
}

/** One search page: a real ToffeePix tool or model, described for the people searching for it. */
export interface LandingPage {
  /** The address, without a slash: toffeepix.com/<slug>. */
  slug: string;
  category: LandingCategory;
  /** Search result title, before " · ToffeePix" is added. */
  title: string;
  /** Search result description, 70 to 160 letters. */
  description: string;
  h1: string;
  /** The short answer at the top, written so a search engine or AI assistant can quote it on its own. */
  answer: string;
  /** Where the button goes: the studio that does this. */
  cta: { href: string; label: string };
  /** Models shown in the price table, by id from MODELS. */
  models: string[];
  steps: { title: string; text: string }[];
  sections: LandingSection[];
  faqs: LandingFaq[];
  /** Other landing pages worth reading next, by slug. */
  related: string[];
}

export const CATEGORY_LABEL: Record<LandingCategory, string> = {
  image: "Image tools",
  video: "Video tools",
  audio: "Voice, music and sound",
  "3d": "3D",
  models: "AI models",
  guides: "Guides",
};

const isPlan = (id: string): id is PlanId => Object.hasOwn(PLANS, id);
const money = (n: number) => n.toLocaleString("en-IN");

/** Credits a model costs for one piece: seconds for video, sound and music, letters for voices. */
export function creditsForModel(id: string, amount = 0, aspect: Aspect = "1:1"): number {
  const model = findModel(id);
  if (!model) throw new Error(`unknown model ${id}`);
  const isVoice = model.use === "voice";
  // Picture tools priced by size are priced for a picture the studio makes in that shape.
  const studio = (SIZES[aspect][0] * SIZES[aspect][1]) / 1e6;
  const mp = id === "repaint" ? billedMegapixels(studio) : studio;
  return creditsToReserve(model, { aspect, durationSec: isVoice ? 0 : amount, chars: isVoice ? amount : undefined, mp });
}

/**
 * Fills in live numbers, so the pages never go stale when a price changes:
 * {credits:model:amount:aspect}, {free}, {plan:id:inr|usd|credits}, {pack:id:inr|usd|credits}.
 */
export function fillTokens(text: string): string {
  return text.replace(/\{([a-z]+)(?::([^}]*))?\}/g, (whole: string, kind: string, rest: string = "") => {
    // The aspect may itself hold a colon (16:9), so it takes everything after the second part.
    const [a = "", b = "", ...more] = rest.split(":");
    const c = more.join(":");
    if (kind === "free") return String(PLANS.free.credits);
    if (kind === "credits") return String(creditsForModel(a, Number(b || 0), (c || "1:1") as Aspect));
    if (kind === "plan" && isPlan(a) && (b === "inr" || b === "usd" || b === "credits")) return money(PLANS[a][b]);
    if (kind === "pack") {
      const pack = PACKS.find((p) => p.id === a);
      if (pack && (b === "inr" || b === "usd" || b === "credits")) return money(pack[b]);
    }
    throw new Error(`unknown token ${whole}`);
  });
}

/** Every piece of text on a page, so tests can check tokens and length in one place. */
export function pageText(page: LandingPage): string[] {
  return [
    page.answer,
    ...page.steps.flatMap((s) => [s.title, s.text]),
    ...page.sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.bullets ?? [])]),
    ...page.faqs.flatMap((f) => [f.q, f.a]),
  ];
}

const LABELS: Record<string, string> = { "ltx-2": "LTX-2", "kling-ai": "Kling AI", "nano-banana": "Nano Banana", "qwen-image": "Qwen-Image", "z-image-turbo": "Z-Image Turbo", "higgsfield-alternative": "Higgsfield alternative", "ai-models": "AI models", "ai-video-cost": "AI video cost" };

/** Short link text that matches what people search for, made from the address. */
export function linkLabel(slug: string): string {
  if (LABELS[slug]) return LABELS[slug];
  const words = slug.split("-").map((w) => (w === "ai" ? "AI" : w === "3d" ? "3D" : w));
  return [words[0]!.charAt(0).toUpperCase() + words[0]!.slice(1), ...words.slice(1)].join(" ");
}

export const wordCount =(page: LandingPage): number => pageText(page).join(" ").split(/\s+/).filter(Boolean).length;

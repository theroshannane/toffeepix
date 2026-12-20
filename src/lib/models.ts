import { creditsFor } from "./plans";

/** A "model" is a 3D object. */
export type Kind = "image" | "video" | "audio" | "model";
export type AudioUse = "voice" | "music" | "sound";
export type Quality = "economy" | "standard" | "premium";
/** "studio" is our own server, which joins finished pieces into a film. */
export type ProviderId = "fal" | "google" | "sandbox" | "studio";
export const ASPECTS = ["1:1", "4:5", "9:16", "16:9", "4:3"] as const;
export type Aspect = (typeof ASPECTS)[number];
export const QUALITIES: Quality[] = ["economy", "standard", "premium"];

/** Pixel sizes near one megapixel for models that take width and height. */
export const SIZES: Record<Aspect, [number, number]> = {
  "1:1": [1024, 1024], "4:5": [896, 1120], "9:16": [768, 1344], "16:9": [1344, 768], "4:3": [1152, 896],
};

export interface Shape { aspect: Aspect; durationSec: number; /** Letters to speak. Only for voices. */ chars?: number; /** Megapixels handled. Only for picture tools. */ mp?: number }

export interface Model {
  id: string;
  name: string;
  provider: ProviderId;
  kind: Kind;
  quality: Quality;
  blurb: string;
  aspects: readonly Aspect[];
  /** Seconds on offer. Empty for images. */
  durations: readonly number[];
  maxReferences: number;
  /** A single-purpose tool (for example background removal): never picked by the router. */
  tool?: boolean;
  /** Needs no prompt. */
  promptless?: boolean;
  /** What an audio model makes. */
  use?: AudioUse;
  /** Works on a finished clip, so the length comes from that clip. */
  followsSource?: boolean;
  /** Costs no credits. */
  free?: boolean;
  /** Open-weight model whose licence allows commercial use. Preferred when it matches the quality asked for. */
  open?: boolean;
  /** Provider cost in US dollars, from the provider's own model page (checked 11 December 2026). */
  costUsd: (shape: Shape) => number;
}

const VIDEO_ASPECTS: Aspect[] = ["16:9", "9:16", "1:1"];
const megapixels = (a: Aspect) => (SIZES[a][0] * SIZES[a][1]) / 1e6;

/** SIZES shrunk to just under one megapixel, in steps of 16, for models billed by each started megapixel. */
export function underOneMegapixel(a: Aspect): [number, number] {
  const [w, h] = SIZES[a];
  const scale = Math.sqrt(0.999e6 / (w * h));
  return [Math.floor((w * scale) / 16) * 16, Math.floor((h * scale) / 16) * 16];
}
/** How far above a whole megapixel a picture may be and still be shrunk to just under it before a tool billed per started megapixel. */
const SHRINK_SLACK = 0.25;

/** The megapixels a per-megapixel picture tool is billed for, once a picture just over a whole number is shrunk to just under it. */
export function billedMegapixels(mp: number): number {
  const whole = Math.floor(mp);
  return whole >= 1 && mp - whole <= SHRINK_SLACK ? whole : mp;
}

/** The size to send a picture at so it is billed as billedMegapixels says. Unchanged when no shrinking helps. */
export function shrunkSize(width: number, height: number): [number, number] {
  const mp = (width * height) / 1e6;
  const target = billedMegapixels(mp);
  if (target === mp) return [width, height];
  const scale = Math.sqrt((target * 0.999e6) / (width * height));
  return [Math.floor(width * scale), Math.floor(height * scale)];
}
const startedMegapixels = (a: Aspect) => Math.ceil((underOneMegapixel(a)[0] * underOneMegapixel(a)[1]) / 1e6);

export const MODELS: Model[] = [
  { id: "z-image-turbo", name: "Z-Image Turbo", provider: "fal", kind: "image", quality: "economy", blurb: "Fast drafts, open source", open: true, aspects: ASPECTS, durations: [], maxReferences: 0, costUsd: (s) => 0.005 * megapixels(s.aspect) },
  { id: "qwen-image", name: "Qwen-Image", provider: "fal", kind: "image", quality: "standard", blurb: "Open source, clear text in pictures", open: true, aspects: ASPECTS, durations: [], maxReferences: 0, costUsd: (s) => 0.02 * startedMegapixels(s.aspect) },
  { id: "nano-banana-3", name: "Nano Banana 3", provider: "google", kind: "image", quality: "standard", blurb: "Accurate text and edits", aspects: ASPECTS, durations: [], maxReferences: 4, costUsd: () => 0.0336 },
  { id: "nano-banana-2", name: "Nano Banana 2", provider: "fal", kind: "image", quality: "standard", blurb: "Edits from references", aspects: ASPECTS, durations: [], maxReferences: 4, costUsd: () => 0.08 },
  { id: "nano-banana-3-2k", name: "Nano Banana 3, 2K", provider: "google", kind: "image", quality: "premium", blurb: "Print-ready detail", aspects: ASPECTS, durations: [], maxReferences: 4, costUsd: () => 0.0504 },
  { id: "background-remove", name: "Background removal", provider: "fal", kind: "image", quality: "standard", blurb: "Cut out the subject", aspects: ASPECTS, durations: [], maxReferences: 1, tool: true, promptless: true, costUsd: () => 0.018 },
  { id: "object-erase", name: "Object removal", provider: "fal", kind: "image", quality: "standard", blurb: "Takes something out of a picture", aspects: ASPECTS, durations: [], maxReferences: 1, tool: true, costUsd: () => 0.024 },
  { id: "repaint", name: "FLUX.1 Fill", provider: "fal", kind: "image", quality: "standard", blurb: "Repaints one part of a picture", aspects: ASPECTS, durations: [], maxReferences: 1, tool: true, costUsd: (s) => 0.05 * Math.ceil(s.mp ?? 1) },
  { id: "expand", name: "FLUX.2 Outpaint", provider: "fal", kind: "image", quality: "standard", blurb: "Adds more picture around the edges", aspects: ASPECTS, durations: [], maxReferences: 1, tool: true, promptless: true, costUsd: (s) => 0.03 + 0.015 * Math.max(0, Math.ceil(s.mp ?? 1) - 1) },
  { id: "upscale", name: "Topaz", provider: "fal", kind: "image", quality: "standard", blurb: "Twice the size, sharper", aspects: ASPECTS, durations: [], maxReferences: 1, tool: true, promptless: true, costUsd: () => 0.08 },
  // The model may run up to 0.7 s over. The extra is reserved, then returned if unused.
  { id: "h3-turbo-480", name: "H3 Max Turbo, draft", provider: "fal", kind: "video", quality: "economy", blurb: "Quick motion tests, 480p", aspects: [...VIDEO_ASPECTS, "4:3"], durations: [5, 10], maxReferences: 1, costUsd: (s) => 0.025 * s.durationSec },
  { id: "h3-turbo-768", name: "H3 Max Turbo", provider: "fal", kind: "video", quality: "standard", blurb: "Good value, 768p", aspects: [...VIDEO_ASPECTS, "4:3"], durations: [5, 10], maxReferences: 1, costUsd: (s) => 0.04 * s.durationSec },
  { id: "ltx-2.3", name: "LTX-2.3", provider: "fal", kind: "video", quality: "standard", blurb: "Open source, 1080p with sound", open: true, aspects: ["16:9", "9:16"], durations: [6, 8, 10], maxReferences: 1, costUsd: (s) => 0.08 * s.durationSec },
  { id: "omni-flash", name: "Gemini Omni Flash", provider: "google", kind: "video", quality: "standard", blurb: "720p with sound", aspects: ["16:9", "9:16"], durations: [5, 10, 15], maxReferences: 1, costUsd: (s) => 0.07 * s.durationSec },
  { id: "kling-v3-pro", name: "Kling v3 Pro", provider: "fal", kind: "video", quality: "premium", blurb: "Cinematic, with sound", aspects: VIDEO_ASPECTS, durations: [5, 10], maxReferences: 1, costUsd: (s) => 0.168 * s.durationSec },
  { id: "video-edit", name: "FLUX 3 video edit", provider: "fal", kind: "video", quality: "standard", blurb: "Changes a clip by words", aspects: ASPECTS, durations: [], maxReferences: 0, tool: true, followsSource: true, costUsd: (s) => 0.03 * s.durationSec },
  { id: "video-extend", name: "H3 Max Turbo extend", provider: "fal", kind: "video", quality: "standard", blurb: "Carries a clip on", aspects: ASPECTS, durations: [5, 10], maxReferences: 0, tool: true, costUsd: (s) => 0.04 * s.durationSec },
  { id: "video-upscale", name: "ByteDance upscaler", provider: "fal", kind: "video", quality: "standard", blurb: "Sharper, in full HD", aspects: ASPECTS, durations: [], maxReferences: 0, tool: true, promptless: true, followsSource: true, costUsd: (s) => 0.0072 * s.durationSec },
  { id: "video-reframe", name: "H3 Max reframe", provider: "fal", kind: "video", quality: "standard", blurb: "A new shape, with the edges filled in", aspects: ["16:9", "9:16", "1:1", "4:3"], durations: [], maxReferences: 0, tool: true, promptless: true, followsSource: true, costUsd: (s) => 0.08 * s.durationSec },
  { id: "lip-sync", name: "VEED lip sync", provider: "fal", kind: "video", quality: "standard", blurb: "Moves the mouth to match a voice", aspects: ASPECTS, durations: [], maxReferences: 0, tool: true, promptless: true, followsSource: true, costUsd: (s) => 0.07 * s.durationSec },
  // ElevenLabs Scribe on fal costs $0.03 a minute of sound. The words are then written onto the video on our own server.
  { id: "captions", name: "ElevenLabs Scribe captions", provider: "fal", kind: "video", quality: "standard", blurb: "Writes what is said onto the video", aspects: ASPECTS, durations: [], maxReferences: 0, tool: true, promptless: true, followsSource: true, costUsd: (s) => (0.03 * s.durationSec) / 60 },
  { id: "motion-lite", name: "DreamActor v2", provider: "fal", kind: "video", quality: "economy", blurb: "Copies a movement onto a picture", aspects: ASPECTS, durations: [], maxReferences: 1, tool: true, followsSource: true, costUsd: (s) => 0.05 * s.durationSec },
  { id: "motion-best", name: "Kling v3 motion control", provider: "fal", kind: "video", quality: "standard", blurb: "Copies a movement, closer to the original", aspects: ASPECTS, durations: [], maxReferences: 1, tool: true, followsSource: true, costUsd: (s) => 0.126 * s.durationSec },
  // Priced from the provider's own example: about $0.96 for five seconds with your own pictures. At least five seconds are billed.
  { id: "world-film", name: "H3 Max 3D to video", provider: "fal", kind: "video", quality: "standard", blurb: "Turns a camera move through a 3D scene into film", aspects: ASPECTS, durations: [], maxReferences: 4, tool: true, followsSource: true, costUsd: (s) => 0.2 * Math.max(5, s.durationSec) + 0.08 },
  { id: "object-fast", name: "Rodin 2.5 Fast", provider: "fal", kind: "model", quality: "economy", blurb: "Quick and simple shapes", aspects: ASPECTS, durations: [], maxReferences: 4, costUsd: () => 0.1 },
  { id: "object-tripo", name: "Tripo H3.1", provider: "fal", kind: "model", quality: "standard", blurb: "Good shape and surface", aspects: ASPECTS, durations: [], maxReferences: 1, costUsd: () => 0.3 },
  { id: "object-hunyuan", name: "Hunyuan 3D Pro", provider: "fal", kind: "model", quality: "premium", blurb: "The most detail", aspects: ASPECTS, durations: [], maxReferences: 1, costUsd: () => 0.375 },
  { id: "voice-lite", name: "Gemini 3.8 Flash Lite voice", provider: "fal", kind: "audio", use: "voice", quality: "standard", blurb: "Clear and natural", aspects: ASPECTS, durations: [], maxReferences: 0, costUsd: (s) => (0.03 * (s.chars ?? 0)) / 1000 },
  { id: "voice-best", name: "Gemini 3.8 Flash voice", provider: "fal", kind: "audio", use: "voice", quality: "premium", blurb: "Takes direction best", aspects: ASPECTS, durations: [], maxReferences: 0, costUsd: (s) => (0.045 * (s.chars ?? 0)) / 1000 },
  { id: "music-ace", name: "ACE-Step", provider: "fal", kind: "audio", use: "music", quality: "standard", blurb: "Open source, instrumental, up to 2 minutes", open: true, aspects: ASPECTS, durations: [15, 30, 60, 120], maxReferences: 0, costUsd: (s) => 0.0002 * s.durationSec },
  { id: "music-stable", name: "Stable Audio 3", provider: "fal", kind: "audio", use: "music", quality: "standard", blurb: "Instrumental, up to 2 minutes", aspects: ASPECTS, durations: [15, 30, 60, 120], maxReferences: 0, costUsd: () => 0.0376 },
  { id: "music-lyria", name: "Lyria 3.5", provider: "fal", kind: "audio", use: "music", quality: "premium", blurb: "Full songs, can sing. The model picks the length", aspects: ASPECTS, durations: [], maxReferences: 0, costUsd: () => 0.1 },
  { id: "sound-eleven", name: "ElevenLabs Sound Effects", provider: "fal", kind: "audio", use: "sound", quality: "standard", blurb: "One sound, or a loop", aspects: ASPECTS, durations: [3, 5, 10, 20, 30], maxReferences: 0, costUsd: (s) => 0.002 * s.durationSec },
  { id: "film-cut", name: "Film cut", provider: "studio", kind: "video", quality: "standard", blurb: "Joins clips, sound and captions", aspects: ASPECTS, durations: [], maxReferences: 0, tool: true, promptless: true, free: true, costUsd: () => 0 },
  { id: "sample-voice", name: "Sample voice", provider: "sandbox", kind: "audio", use: "voice", quality: "standard", blurb: "Placeholder, no AI model connected", aspects: ASPECTS, durations: [], maxReferences: 0, costUsd: () => 0 },
  { id: "sample-music", name: "Sample music", provider: "sandbox", kind: "audio", use: "music", quality: "standard", blurb: "Placeholder, no AI model connected", aspects: ASPECTS, durations: [15, 30, 60], maxReferences: 0, costUsd: () => 0 },
  { id: "sample-sound", name: "Sample sound", provider: "sandbox", kind: "audio", use: "sound", quality: "standard", blurb: "Placeholder, no AI model connected", aspects: ASPECTS, durations: [3, 5, 10], maxReferences: 0, costUsd: () => 0 },
  { id: "sample-image", name: "Sample image", provider: "sandbox", kind: "image", quality: "economy", blurb: "Placeholder, no AI model connected", aspects: ASPECTS, durations: [], maxReferences: 4, costUsd: () => 0 },
  { id: "sample-video", name: "Sample video", provider: "sandbox", kind: "video", quality: "economy", blurb: "Placeholder, no AI model connected", aspects: [...VIDEO_ASPECTS, "4:3"], durations: [5, 10], maxReferences: 1, costUsd: (s) => 0.008 * s.durationSec },
  { id: "sample-object", name: "Sample object", provider: "sandbox", kind: "model", quality: "economy", blurb: "Placeholder, no AI model connected", aspects: ASPECTS, durations: [], maxReferences: 4, costUsd: () => 0 },
];

/** Seconds a video may overrun, held back with the reservation. */
const OVERRUN: Partial<Record<string, number>> = { "h3-turbo-480": 0.7, "h3-turbo-768": 0.7 };

export const findModel = (id: string): Model | undefined => MODELS.find((m) => m.id === id);

/** The shape on offer that is closest to a picture's own. */
export function nearestAspect(width: number | null, height: number | null): Aspect {
  if (!width || !height) return "1:1";
  const off = (a: Aspect) => Math.abs(Math.log(width / height / (SIZES[a][0] / SIZES[a][1])));
  return [...ASPECTS].sort((a, b) => off(a) - off(b))[0]!;
}

/** Credits set aside before the job starts. */
export const creditsToReserve = (m: Model, s: Shape): number => m.free ? 0 : creditsFor(m.costUsd({ ...s, durationSec: s.durationSec + (OVERRUN[m.id] ?? 0) }));

/** Credits owed for what was delivered, never more than was set aside. */
export const creditsToCharge = (m: Model, s: Shape, actualSec: number | null, reserved: number): number =>
  m.free ? 0 : Math.min(reserved, creditsFor(m.costUsd({ ...s, durationSec: actualSec ?? s.durationSec })));

/** The longest supported duration not above the one asked for, else the shortest. */
export function nearestDuration(m: Model, wanted: number): number {
  if (m.durations.length === 0) return 0;
  return [...m.durations].reverse().find((d) => d <= wanted) ?? m.durations[0]!;
}

/** Shapes at least one video model makes. */
export const VIDEO_SHAPES: readonly Aspect[] = ASPECTS.filter((a) => MODELS.some((m) => m.kind === "video" && !m.tool && m.provider !== "sandbox" && m.aspects.includes(a)));

/** A shape a video model makes: the one asked for, or the standard one facing the same way (a 4:5 post becomes 9:16). */
export function videoShape(a: Aspect): Aspect {
  if (VIDEO_SHAPES.includes(a)) return a;
  const [w, h] = a.split(":").map(Number) as [number, number];
  return w > h ? "16:9" : w < h ? "9:16" : "1:1";
}

/** How many pictures a 3D quality takes. Only one 3D model reads several views of the same thing. */
export function objectViews(q: Quality): number {
  return Math.max(1, ...MODELS.filter((m) => m.kind === "model" && !m.tool && m.provider !== "sandbox" && m.quality === q).map((m) => m.maxReferences));
}

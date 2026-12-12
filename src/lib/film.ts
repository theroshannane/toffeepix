import type { Aspect, Quality } from "./models";

/* ---------- Styles ---------- */

export interface FilmStyle { id: string; name: string; note: string; look: string; voice: string; music: string }

/** Our own house styles. None imitates a living director, a studio or a film. */
export const STYLES = [
  { id: "documentary", name: "Documentary", note: "Honest and close", look: "Observational documentary. Natural available light, handheld at eye level, true colours, real textures.", voice: "A calm, unhurried narrator", music: "Sparse piano and soft strings, thoughtful" },
  { id: "commercial", name: "Commercial", note: "Bright and quick", look: "Clean commercial. Bright soft key light, crisp focus, tidy composition, fresh saturated colours.", voice: "Bright and friendly, with energy", music: "Upbeat acoustic pop, hand claps, positive" },
  { id: "travel", name: "Travel film", note: "Wide and warm", look: "Travel film. Golden hour light, sweeping wide views, rich natural colour, gentle flowing movement.", voice: "Warm and full of wonder", music: "Cinematic acoustic guitar, hopeful, building" },
  { id: "fashion", name: "Fashion film", note: "Poised and graphic", look: "Fashion film. Sculpted side light, strong silhouettes, plain backdrops, muted palette with one bold accent.", voice: "Low and cool, few words", music: "Minimal electronic, steady pulse, stylish" },
  { id: "luxury", name: "Luxury advert", note: "Slow and rich", look: "Luxury advert. Low-key warm light, deep shadows, macro detail, slow deliberate movement, polished surfaces.", voice: "Soft, confident and slow", music: "Elegant strings and piano, restrained" },
  { id: "thriller", name: "Thriller", note: "Tense and dark", look: "Thriller. Hard single light source, long shadows, cold colour, tight framing, slow creeping camera.", voice: "Hushed and tense", music: "Low drones, ticking pulse, suspense" },
  { id: "scifi", name: "Science fiction", note: "Vast and strange", look: "Science fiction. Immense scale, practical glowing light, haze in the air, teal and amber, precise geometry.", voice: "Measured and grave", music: "Deep synthesiser pads, slow and vast" },
  { id: "music", name: "Music video", note: "Bold and rhythmic", look: "Music video. Coloured light, strong contrast, dynamic angles, energetic movement, graphic framing.", voice: "Rhythmic and confident", music: "Punchy electronic pop, driving beat" },
  { id: "corporate", name: "Corporate film", note: "Clear and human", look: "Corporate film. Daylight interiors, real people at work, clean lines, balanced neutral colour, steady camera.", voice: "Clear, warm and professional", music: "Light uplifting corporate, piano and soft drums" },
] as const satisfies readonly FilmStyle[];
export type StyleId = (typeof STYLES)[number]["id"];
export const STYLE_IDS = STYLES.map((s) => s.id) as [StyleId, ...StyleId[]];
export const styleOf = (id: string): FilmStyle => STYLES.find((s) => s.id === id) ?? STYLES[0];

export const FILM_ASPECTS = ["16:9", "9:16", "1:1"] as const satisfies readonly Aspect[];
export const FILM_LENGTHS = [15, 30, 60] as const;
export const MAX_SHOTS = 12;

/** Languages the voices speak and the captions can draw. */
export const LANGUAGES = ["English", "Hindi", "Marathi", "Arabic", "French", "German", "Indonesian", "Italian", "Portuguese", "Spanish", "Turkish"] as const;

/* ---------- What a film is made of ---------- */

export interface Shot {
  id: string; scene: string; title: string;
  /** What we see happen. */
  action: string; camera: string; light: string;
  /** Words spoken over this shot. */
  line: string;
  /** The character speaking. Empty for the narrator. */
  speaker: string;
  seconds: 5 | 10; characterIds: string[]; include: boolean;
  /** A still or a take picked by hand. Otherwise the newest is used. */
  frame: string | null; take: string | null;
}

export interface FilmContent {
  idea: string; logline: string; style: StyleId; look: string; aspect: (typeof FILM_ASPECTS)[number]; quality: Quality; language: string;
  /** The narrator. Empty for no narrator. */
  voice: string;
  /** `assetId` is music picked by hand. Otherwise the newest made for the film plays. No volume, no music. */
  music: { prompt: string; assetId: string | null; volume: number };
  captions: boolean; keepSound: boolean; shots: Shot[];
}

/** A film's edit: which clips in what order, and the sound laid over them. The clips themselves are never changed. */
export interface Cut {
  clips: { assetId: string; seconds: number; caption: string }[];
  voice: { assetId: string; atSec: number }[];
  music: { assetId: string; volume: number } | null;
  /** Keep the sound that came with each clip. */
  keepSound: boolean;
  captions: boolean;
  /** Keep a single clip's picture exactly as it is. */
  untouched?: boolean;
}

/** What each part would cost. Null when no model can make it. */
export interface Price { model: string; credits: number }
export interface FilmPrices { shots: Record<string, { frame: Price | null; take: Price | null; line: Price | null }>; music: Price | null }

/* ---------- What has been made so far ---------- */

export interface FilmAsset { id: string; kind: string; durationMs: number | null }
/** The part of a job that matters to a film. Newest first, always. */
export interface FilmJob<A extends FilmAsset = FilmAsset> { id: string; part: string | null; status: string; prompt: string; error: string | null; sound: { voices: string[] } | null; asset: A | null }

export type ShotPart = "frame" | "take" | "line";
export const partName = (part: ShotPart, shotId: string): string => `${part}:${shotId}`;

const isRunning = (job: FilmJob) => job.status === "queued" || job.status === "processing";

export interface ShotState<J extends FilmJob> {
  frames: J[]; takes: J[];
  frame: J["asset"]; take: J["asset"]; line: J["asset"];
  running: ShotPart[];
  /** The newest try of a part, when that try failed. */
  failed: J | null;
  seconds: number;
}

const CUSHION = 0.35;

/** Where one shot has got to. A spoken line only counts while its words and voice still match. */
export function shotState<J extends FilmJob>(shot: Shot, jobs: readonly J[], voice: string): ShotState<J> {
  const of = (part: ShotPart) => jobs.filter((j) => j.part === partName(part, shot.id));
  const finished = (list: J[]) => list.filter((j) => j.asset);
  const pickOne = (list: J[], chosen: string | null): J["asset"] => (list.find((j) => j.asset?.id === chosen) ?? list[0])?.asset ?? null;
  const [frames, takes] = [finished(of("frame")), finished(of("take"))];
  const line = finished(of("line")).find((j) => j.prompt === shot.line.trim() && j.sound?.voices[0] === voice)?.asset ?? null;
  const take = pickOne(takes, shot.take);
  const parts: ShotPart[] = ["frame", "take", "line"];
  const picture = take?.durationMs ? Math.min(take.durationMs / 1000, shot.seconds + 1) : shot.seconds;
  const spoken = line?.durationMs ? line.durationMs / 1000 + CUSHION : 0;
  return {
    frames, takes, frame: pickOne(frames, shot.frame), take, line, running: parts.filter((p) => of(p).some(isRunning)),
    failed: parts.map((p) => of(p)[0]).find((j) => j?.status === "failed") ?? null,
    seconds: Math.max(picture, spoken),
  };
}

/** Who says a shot's line: the character's own voice, or the narrator's. */
export function voiceFor(shot: Shot, content: Pick<FilmContent, "voice">, voices: Readonly<Record<string, string>>): string {
  return (shot.speaker && voices[shot.speaker]) || content.voice;
}

/** The music made for this film, unless other music was picked by hand. */
export function filmMusic<J extends FilmJob>(content: Pick<FilmContent, "music">, jobs: readonly J[]): J["asset"] {
  return content.music.assetId ? null : jobs.find((j) => j.part === "music" && j.asset)?.asset ?? null;
}

/** The whole edit, or null while a shot still has no picture. */
export function buildCut(content: FilmContent, jobs: readonly FilmJob[], voices: Readonly<Record<string, string>>): Cut | null {
  const clips: Cut["clips"] = [];
  const voice: Cut["voice"] = [];
  let at = 0;
  for (const shot of content.shots.filter((s) => s.include)) {
    const state = shotState(shot, jobs, voiceFor(shot, content, voices));
    const picture = state.take ?? state.frame;
    if (!picture) return null;
    clips.push({ assetId: picture.id, seconds: Math.round(state.seconds * 100) / 100, caption: shot.line.trim() });
    if (state.line) voice.push({ assetId: state.line.id, atSec: Math.round(at * 100) / 100 });
    at += state.seconds;
  }
  if (clips.length === 0) return null;
  const musicId = filmMusic(content, jobs)?.id ?? content.music.assetId;
  const { volume } = content.music;
  return { clips, voice, music: musicId && volume > 0 ? { assetId: musicId, volume } : null, keepSound: content.keepSound, captions: content.captions };
}

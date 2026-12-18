import type { AudioUse, Quality } from "@/lib/models";
import { DEFAULT_VOICE } from "@/lib/sound";

export interface SoundSettings { use: AudioUse; text: string; voices: string[]; style: string; quality: Quality; durationSec: number; loop: boolean; tags: string[] }

export const LENGTHS: Record<AudioUse, number[]> = { voice: [], music: [15, 30, 60, 120], sound: [3, 5, 10, 20, 30] };

export const MUSIC_TAGS = {
  Style: ["Cinematic", "Acoustic", "Lo-fi", "Electronic", "Jazz", "Indian classical", "Ambient", "Pop"],
  Mood: ["Calm", "Happy", "Hopeful", "Dramatic", "Romantic", "Tense", "Proud"],
  Instruments: ["Piano", "Guitar", "Strings", "Drums", "Tabla", "Flute", "Synth"],
};

export const SOUND_LABEL: Record<AudioUse, string> = { voice: "Voice", music: "Music", sound: "Effect" };

const BLANK: SoundSettings = { use: "voice", text: "", voices: [DEFAULT_VOICE], style: "", quality: "standard", durationSec: 0, loop: false, tags: [] };

/** Choices that make sense after switching between voice, music and effects. */
export function switchTo(s: SoundSettings, use: AudioUse): SoundSettings {
  return { ...s, use, tags: [], loop: false, quality: "standard", durationSec: use === "music" ? 30 : use === "sound" ? 5 : 0 };
}

export function soundFrom(params: URLSearchParams): SoundSettings {
  const given = params.get("use");
  const use: AudioUse = given === "music" || given === "sound" ? given : "voice";
  const start = { ...switchTo(BLANK, use), quality: use !== "sound" && params.get("quality") === "premium" ? "premium" as const : "standard" as const };
  const voices = (params.get("voices") ?? "").split(",").filter(Boolean).slice(0, 2);
  const seconds = Number(params.get("seconds"));
  return { ...start, text: (params.get("text") ?? "").slice(0, 3000), style: (params.get("style") ?? "").slice(0, 300), voices: voices.length > 0 ? voices : start.voices, durationSec: LENGTHS[use].includes(seconds) ? seconds : start.durationSec };
}

/** The words sent to the model: what the person wrote, and the tags they tapped. */
export const soundText = (s: SoundSettings): string => (s.use === "music" ? [s.text.trim(), ...s.tags].filter(Boolean).join(", ") : s.text.trim());

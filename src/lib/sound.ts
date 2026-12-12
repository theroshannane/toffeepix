import type { AudioUse } from "./models";

export interface Voice { id: string; sounds: string; person: "woman" | "man" }

/** The voices on offer, with how Google describes each one. */
export const VOICES: Voice[] = [
  { id: "Sulafat", sounds: "warm", person: "woman" }, { id: "Kore", sounds: "firm", person: "woman" }, { id: "Aoede", sounds: "breezy", person: "woman" }, { id: "Leda", sounds: "youthful", person: "woman" },
  { id: "Vindemiatrix", sounds: "gentle", person: "woman" }, { id: "Achernar", sounds: "soft", person: "woman" }, { id: "Zephyr", sounds: "bright", person: "woman" }, { id: "Despina", sounds: "smooth", person: "woman" },
  { id: "Gacrux", sounds: "mature", person: "woman" }, { id: "Laomedeia", sounds: "upbeat", person: "woman" }, { id: "Erinome", sounds: "clear", person: "woman" }, { id: "Callirrhoe", sounds: "easy-going", person: "woman" },
  { id: "Autonoe", sounds: "bright", person: "woman" }, { id: "Pulcherrima", sounds: "forward", person: "woman" },
  { id: "Charon", sounds: "informative", person: "man" }, { id: "Achird", sounds: "friendly", person: "man" }, { id: "Algieba", sounds: "smooth", person: "man" }, { id: "Puck", sounds: "upbeat", person: "man" },
  { id: "Orus", sounds: "firm", person: "man" }, { id: "Iapetus", sounds: "clear", person: "man" }, { id: "Algenib", sounds: "gravelly", person: "man" }, { id: "Enceladus", sounds: "breathy", person: "man" },
  { id: "Fenrir", sounds: "excitable", person: "man" }, { id: "Umbriel", sounds: "easy-going", person: "man" }, { id: "Rasalgethi", sounds: "informative", person: "man" }, { id: "Alnilam", sounds: "firm", person: "man" },
  { id: "Schedar", sounds: "even", person: "man" }, { id: "Sadaltager", sounds: "knowledgeable", person: "man" }, { id: "Sadachbia", sounds: "lively", person: "man" }, { id: "Zubenelgenubi", sounds: "casual", person: "man" },
];
export const VOICE_IDS = VOICES.map((v) => v.id) as [string, ...string[]];
export const DEFAULT_VOICE = "Sulafat";

/** The most letters each kind of sound takes. */
export const MAX_TEXT: Record<AudioUse, number> = { voice: 3000, music: 1500, sound: 450 };

/** What the model makers allow. Each is listed for commercial use on fal (checked 11 December 2026). */
export const SOUND_RIGHTS: Record<AudioUse, string> = {
  voice: "A stock AI voice, not a copy of a real person. Fine for adverts and paid work.",
  music: "Made by a model cleared for commercial use. Fine for adverts and paid work.",
  sound: "Made by a model cleared for commercial use. Fine for adverts and paid work.",
};

export interface Turn { speaker: string; text: string }

/** Reads lines like "Asha: Hello". Null unless exactly two people speak. */
export function readDialogue(script: string): Turn[] | null {
  const turns: Turn[] = [];
  for (const line of script.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const match = /^([^:]{1,30}):\s*(\S.*)$/.exec(line);
    const last = turns.at(-1);
    if (match) turns.push({ speaker: match[1]!.trim(), text: match[2]! });
    else if (last) turns[turns.length - 1] = { ...last, text: `${last.text} ${line}` };
    else return null;
  }
  return new Set(turns.map((t) => t.speaker)).size === 2 ? turns : null;
}

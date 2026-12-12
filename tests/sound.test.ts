import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { beforeAll, describe, expect, test } from "vitest";
import { findModel, creditsToReserve, MODELS } from "@/lib/models";
import { readDialogue, VOICES } from "@/lib/sound";
import { checkAudio, toWav } from "@/server/audio";
import { captionPicture, cutAssetIds, cutSeconds, renderCut, subtitles, type Cut } from "@/server/cut";
import { BadOutput, checkVideo } from "@/server/media";
import { falRequest } from "@/server/providers/fal";
import type { ProviderJob } from "@/server/providers/types";
import { rankModels } from "@/server/router";

const dir = mkdtempSync(path.join(os.tmpdir(), "uci-sound-"));
const made = (name: string, args: string[]): string => { const file = path.join(dir, name); execFileSync("ffmpeg", ["-v", "error", "-y", ...args, file]); return file; };
const read = (file: string) => execFileSync("/bin/cat", [file], { maxBuffer: 64 * 1024 * 1024 });

let tone: string;
let clip: string;
let silentClip: string;
let still: string;

beforeAll(async () => {
  tone = made("tone.mp3", ["-f", "lavfi", "-i", "sine=frequency=300:duration=2", "-c:a", "libmp3lame"]);
  clip = made("clip.mp4", ["-f", "lavfi", "-i", "testsrc2=s=640x360:d=2:r=24", "-f", "lavfi", "-i", "sine=frequency=500:duration=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest"]);
  silentClip = made("mute.mp4", ["-f", "lavfi", "-i", "testsrc2=s=360x640:d=2:r=30", "-c:v", "libx264", "-pix_fmt", "yuv420p"]);
  still = path.join(dir, "still.jpg");
  writeFileSync(still, await sharp({ create: { width: 800, height: 600, channels: 3, background: "#2563eb" } }).jpeg().toBuffer());
});

describe("sound files", () => {
  test("a WAV becomes an MP3 with its length and its bars", async () => {
    const wav = made("voice.wav", ["-f", "lavfi", "-i", "sine=frequency=220:duration=3"]);
    const checked = await checkAudio(read(wav), { madeHere: true });
    expect(checked).toMatchObject({ mime: "audio/mpeg", ext: "mp3", width: null });
    expect(checked.durationMs).toBeGreaterThan(2900);
    expect(checked.durationMs).toBeLessThan(3200);
    expect(checked.peaks).toHaveLength(72);
    expect(Math.max(...checked.peaks)).toBe(1);
    const kept = path.join(dir, "kept.mp3");
    writeFileSync(kept, checked.bytes);
    expect((await toWav(kept)).subarray(0, 4).toString()).toBe("RIFF");
  });

  test("silence, nonsense and other file types are refused", async () => {
    const quiet = made("quiet.wav", ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", "2"]);
    await expect(checkAudio(read(quiet), { madeHere: true })).rejects.toThrow("silent");
    await expect(checkAudio(Buffer.from("not a sound at all"), { madeHere: false })).rejects.toThrow(BadOutput);
    await expect(checkAudio(Buffer.concat([Buffer.from("RIFF0000WAVE"), Buffer.from("junk")]), { madeHere: false })).rejects.toThrow(BadOutput);
    await expect(checkAudio(read(clip), { madeHere: false })).rejects.toThrow(BadOutput);
  });
});

describe("what each sound costs", () => {
  const price = (id: string, chars: number, durationSec = 0) => creditsToReserve(findModel(id)!, { aspect: "1:1", durationSec, chars });
  test("voices by the letter, music by the track, effects by the second", () => {
    expect(price("voice-lite", 100)).toBe(1);
    expect(price("voice-lite", 1000)).toBe(4);
    expect(price("voice-best", 1000)).toBe(6);
    expect(price("music-stable", 50, 30)).toBe(price("music-stable", 50, 120));
    expect(price("sound-eleven", 40, 5)).toBe(2);
    expect(price("film-cut", 0, 60)).toBe(0);
  });

  test("a request for one kind of sound never gets another", () => {
    const ctx = { available: new Set(["fal", "google", "studio"] as const), successRate: {} };
    const ids = (req: object) => rankModels({ kind: "audio", quality: "standard", aspect: "1:1", durationSec: 0, references: 0, ...req } as never, ctx).map((c) => c.model.id);
    expect(ids({ use: "voice" })).toEqual(["voice-lite", "voice-best"]);
    expect(ids({ use: "music", durationSec: 30 })).toEqual(["music-ace", "music-stable", "music-lyria"]);
    expect(ids({ use: "sound", durationSec: 5 })).toEqual(["sound-eleven"]);
    expect(ids({})).toEqual([]);
    expect(rankModels({ kind: "video", quality: "standard", aspect: "16:9", durationSec: 5, references: 0 }, ctx).map((c) => c.model.id)).not.toContain("film-cut");
  });

  test("every voice and model id is used once", () => {
    expect(new Set(VOICES.map((v) => v.id)).size).toBe(VOICES.length);
    expect(new Set(MODELS.map((m) => m.id)).size).toBe(MODELS.length);
  });
});

describe("asking for speech", () => {
  const job = (over: Partial<ProviderJob>): ProviderJob => ({ id: "j", model: findModel("voice-lite")!, prompt: "Hello there", aspect: "1:1", durationSec: 0, references: [], requestId: null, meta: {}, ...over });
  const voice = (voices: string[], style = "") => ({ use: "voice" as const, voices, style, loop: false });

  test("one narrator, with the directions kept out of the words", () => {
    expect(falRequest(job({ sound: voice(["Kore"], "calm and slow") }))).toEqual({ endpoint: "google/gemini-3.8-flash-lite-tts", body: { prompt: "Hello there", voice: "Kore", style_instructions: "calm and slow" } });
  });

  test("two people talking", () => {
    const { body } = falRequest(job({ prompt: "Asha: Hello\nBen: Hi\nhow are you?", sound: voice(["Kore", "Puck"]) }));
    expect(body).toEqual({ speakers: [{ speaker_id: "Asha", voice: "Kore" }, { speaker_id: "Ben", voice: "Puck" }], turns: [{ speaker_id: "Asha", text: "Hello" }, { speaker_id: "Ben", text: "Hi how are you?" }] });
  });

  test("a dialogue needs two speakers, no more and no fewer", () => {
    expect(readDialogue("Asha: Hello")).toBeNull();
    expect(readDialogue("A: one\nB: two\nC: three")).toBeNull();
    expect(readDialogue("no names here")).toBeNull();
    expect(readDialogue("")).toBeNull();
  });

  test("music and effects ask for the length chosen", () => {
    expect(falRequest(job({ model: findModel("music-stable")!, durationSec: 30 })).body).toMatchObject({ duration: 30 });
    expect(falRequest(job({ model: findModel("sound-eleven")!, durationSec: 5, sound: { use: "sound", voices: [], style: "", loop: true } })).body).toMatchObject({ duration_seconds: 5, loop: true });
  });
});

describe("cutting a film", () => {
  const files = () => ({ a: { path: clip, mime: "video/mp4" }, b: { path: silentClip, mime: "video/mp4" }, c: { path: still, mime: "image/jpeg" }, v: { path: tone, mime: "audio/mpeg" }, m: { path: tone, mime: "audio/mpeg" } });
  const cut: Cut = { clips: [{ assetId: "a", seconds: 2, caption: "Hello & <welcome>" }, { assetId: "b", seconds: 3, caption: "" }, { assetId: "c", seconds: 2, caption: "The end" }], voice: [{ assetId: "v", atSec: 0 }, { assetId: "v", atSec: 5 }], music: { assetId: "m", volume: 0.3 }, keepSound: true, captions: true };

  test("clips of any shape, a still, voices, music and captions become one film", async () => {
    const film = await renderCut(cut, "16:9", files());
    const checked = await checkVideo(film, { aspect: "16:9", durationSec: 7, fromImage: false });
    expect(checked).toMatchObject({ width: 1280, height: 720 });
    expect(checked.durationMs).toBeGreaterThan(6900);
    expect(checked.durationMs).toBeLessThan(7200);
    const file = path.join(dir, "film.mp4");
    writeFileSync(file, film);
    const heard = await checkAudio(read(made("heard.wav", ["-i", file])), { madeHere: true });
    expect(heard.durationMs).toBeGreaterThan(6800);
  }, 60_000);

  test("one silent clip with nothing over it still works", async () => {
    const film = await renderCut({ clips: [{ assetId: "b", seconds: 1.5, caption: "" }], voice: [], music: null, keepSound: false, captions: false }, "9:16", files());
    expect(await checkVideo(film, { aspect: "9:16", durationSec: 1.5, fromImage: false })).toMatchObject({ width: 720, height: 1280 });
  }, 60_000);

  test("a file that is not what it says is refused, not followed", async () => {
    const trap = path.join(dir, "trap.mp4");
    writeFileSync(trap, "#EXTM3U\n#EXTINF:1,\nfile:///etc/passwd\n");
    await expect(renderCut({ ...cut, clips: [{ assetId: "a", seconds: 1, caption: "" }], voice: [], music: null }, "1:1", { a: { path: trap, mime: "video/mp4" } })).rejects.toThrow(BadOutput);
  });

  test("captions fit inside the picture in any language", async () => {
    for (const words of ["Short", "A much longer line that has to wrap because nobody could read it all on one line of a phone screen", "घर जैसा कुछ नहीं", "<b>&\"'"]) {
      const { width, height } = await sharp(await captionPicture(words, [720, 1280])).metadata();
      expect([width, height]).toEqual([720, 1280]);
    }
  });

  test("subtitles line up with the clips", () => {
    expect(subtitles(cut)).toBe("1\n00:00:00,000 --> 00:00:02,000\nHello & <welcome>\n\n2\n00:00:05,000 --> 00:00:07,000\nThe end\n");
    expect(cutSeconds(cut)).toBe(7);
    expect(cutAssetIds(cut)).toEqual(["a", "b", "c", "v", "m"]);
  });
});

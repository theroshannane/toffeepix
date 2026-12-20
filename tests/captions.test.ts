import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { findModel, creditsToReserve } from "@/lib/models";
import { findTool } from "@/lib/tools";
import { burnCaptions, captionLines, speechTrack, wordsFromScribe, type Word } from "@/server/captions";
import { captionPlate, evenLines } from "@/server/cut";

const said = (text: string, start: number, end = start + 0.3): Word => ({ text, start, end });

describe("caption lines", () => {
  test("a sentence end starts a new caption", () => {
    const lines = captionLines([said("Hello", 0), said("there.", 0.35), said("How", 0.8), said("are", 1.1), said("you?", 1.4)], 5);
    expect(lines.map((l) => l.text)).toEqual(["Hello there.", "How are you?"]);
  });

  test("a pause starts a new caption", () => {
    const lines = captionLines([said("Wait", 0), said("for", 0.35), said("it", 2.0)], 5);
    expect(lines.map((l) => l.text)).toEqual(["Wait for", "it"]);
  });

  test("long speech is cut into captions short enough to read", () => {
    const words = "this is a much longer stretch of speech that keeps going without any pause at all".split(" ").map((w, i) => said(w, i * 0.3, i * 0.3 + 0.28));
    const lines = captionLines(words, 30);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(line.text.length).toBeLessThanOrEqual(32);
      expect(line.end - line.start).toBeLessThanOrEqual(3.6);
    }
    expect(lines.map((l) => l.text).join(" ")).toBe(words.map((w) => w.text).join(" "));
  });

  test("captions stay on screen long enough, close small gaps and never pass the end", () => {
    const lines = captionLines([said("Go.", 0, 0.2), said("Now.", 1.5, 1.7), said("Last", 4.6, 4.9)], 4.8);
    expect(lines[0]!.end).toBeCloseTo(0.8);
    expect(lines[1]!.end).toBeCloseTo(2.3);
    expect(lines[2]!.end).toBeLessThanOrEqual(4.8);
  });

  test("a gap of under a third of a second is closed, so words do not flicker", () => {
    const lines = captionLines([said("One.", 0, 1.0), said("Two.", 1.2, 2.0)], 3);
    expect(lines[0]!.end).toBeCloseTo(1.2);
  });

  test("languages written without spaces keep their words together", () => {
    const words = [{ ...said("你好", 0), spaceAfter: false }, { ...said("世界", 0.3), spaceAfter: false }];
    expect(captionLines(words, 2)[0]!.text).toBe("你好世界");
  });

  test("Hindi sentences end at the danda", () => {
    const lines = captionLines([said("नमस्ते", 0), said("दोस्तों।", 0.4), said("चलिए", 0.9)], 3);
    expect(lines.map((l) => l.text)).toEqual(["नमस्ते दोस्तों।", "चलिए"]);
  });

  test("nothing said means no captions", () => {
    expect(captionLines([], 5)).toEqual([]);
    expect(captionLines([said("  ", 0)], 5)).toEqual([]);
  });
});

describe("splitting a caption into even lines", () => {
  test("no short word is left alone on the second line", () => {
    expect(evenLines("Each line should appear as it is", 2)).toBe("Each line should\nappear as it is");
  });

  test("three lines come out about the same length, with every word kept in order", () => {
    const text = "The quick brown fox jumps over the lazy dog while the farmer watches from the gate";
    const rows = evenLines(text, 3).split("\n");
    expect(rows).toHaveLength(3);
    expect(rows.join(" ")).toBe(text);
    const lengths = rows.map((r) => r.length);
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThanOrEqual(10);
  });

  test("one line, one word, or text without spaces is left alone", () => {
    expect(evenLines("Hello there", 1)).toBe("Hello there");
    expect(evenLines("Supercalifragilistic", 2)).toBe("Supercalifragilistic");
    expect(evenLines("今日はいい天気ですね", 2)).toBe("今日はいい天気ですね");
  });

  test("extra spaces do not make empty lines", () => {
    expect(evenLines("  Each   line should appear as it   is ", 2)).toBe("Each line should\nappear as it is");
  });

  test("a caption that does not fit is drawn as two lines of about half the width", async () => {
    const text = "Each line should appear as it is";
    const wide = await captionPlate(text, 38, 10_000);
    const split = await captionPlate(text, 38, Math.round(wide.width * 0.9));
    expect(split.height).toBeGreaterThan(wide.height * 1.5);
    expect(split.width).toBeLessThan(wide.width * 0.7);
  });
});

describe("reading speech-to-text", () => {
  test("words and the spaces between them", () => {
    const body = { words: [
      { text: "Hi", type: "word", start: 0, end: 0.2 }, { text: " ", type: "spacing", start: 0.2, end: 0.25 },
      { text: "all.", type: "word", start: 0.25, end: 0.5 }, { text: "(laughs)", type: "audio_event", start: 0.6, end: 1 },
    ] };
    expect(wordsFromScribe(body)).toEqual([{ text: "Hi", start: 0, end: 0.2, spaceAfter: true }, { text: "all.", start: 0.25, end: 0.5, spaceAfter: false }]);
  });

  test("an odd answer gives no words instead of breaking", () => {
    expect(wordsFromScribe(null)).toEqual([]);
    expect(wordsFromScribe({ words: "nope" })).toEqual([]);
    expect(wordsFromScribe({ words: [{ text: "x", type: "word", start: null, end: 1 }] })).toEqual([]);
  });
});

describe("the captions tool", () => {
  test("is priced from the length of the clip", () => {
    const model = findModel("captions")!;
    expect(model.tool && model.followsSource).toBe(true);
    expect(model.costUsd({ aspect: "16:9", durationSec: 60 })).toBeCloseTo(0.03);
    expect(creditsToReserve(model, { aspect: "16:9", durationSec: 10 })).toBe(1);
    expect(creditsToReserve(model, { aspect: "16:9", durationSec: 120 })).toBe(8);
    expect(findTool("clip-captions")).toMatchObject({ source: "video", makes: "video", models: ["captions"], maxSeconds: 120 });
  });
});

describe("writing captions onto a video", () => {
  let dir = "";
  let clip = "";
  let mute = "";
  beforeAll(() => {
    dir = mkdtempSync(path.join(os.tmpdir(), "captions-test-"));
    clip = path.join(dir, "clip.mp4");
    mute = path.join(dir, "mute.mp4");
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=360x640:d=2:r=24", "-f", "lavfi", "-i", "sine=frequency=400:duration=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", clip]);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=320x240:d=1:r=24", "-c:v", "libx264", "-pix_fmt", "yuv420p", mute]);
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test("keeps the size, length and sound, with the words drawn in", async () => {
    const bytes = await burnCaptions(clip, [{ text: "Hello there.", start: 0, end: 1 }, { text: "नमस्ते दोस्तों", start: 1, end: 2 }]);
    const out = path.join(dir, "out.mp4");
    writeFileSync(out, bytes);
    const about = spawnSync("ffmpeg", ["-hide_banner", "-i", out]).stderr.toString();
    expect(about).toMatch(/Video:.*360x640/);
    expect(about).toMatch(/Audio:/);
    const [, m, sec] = /Duration: 00:(\d\d):(\d\d\.\d+)/.exec(about) ?? [];
    expect(Number(m) * 60 + Number(sec)).toBeGreaterThan(1.8);
    // The bottom of the first frame now has the dark plate the words sit on, so it differs from the original.
    const frame = (file: string) => execFileSync("ffmpeg", ["-v", "error", "-i", file, "-frames:v", "1", "-vf", "crop=360:120:0:500", "-f", "rawvideo", "-pix_fmt", "gray", "pipe:1"]);
    expect(frame(out).equals(frame(clip))).toBe(false);
  });

  test("the sound is pulled out small for speech-to-text, and a silent video has none", async () => {
    const sound = await speechTrack(clip);
    expect(sound?.length).toBeGreaterThan(1000);
    expect(await speechTrack(mute)).toBeNull();
  });
});

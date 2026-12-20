import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { captionPlate, oneAtATime } from "./cut";
import { BadOutput } from "./media";

const run = promisify(execFile);

/** One spoken word and when it was said, in seconds. `spaceAfter` is false where the language writes words together. */
export interface Word { text: string; start: number; end: number; spaceAfter?: boolean }
/** One caption on screen. */
export interface Line { text: string; start: number; end: number }

const MOST_CHARS = 32;
const MOST_SECONDS = 3.2;
const PAUSE = 0.7;
const SHORTEST = 0.8;
/** A gap this small between two captions is closed, so the words do not flicker. */
const CLOSE_GAP = 0.35;
const ENDS_SENTENCE = /[.!?…।؟]["'”’)]?$/;
const BURN_MS = 4 * 60_000;
const ONLY_FILES = ["-protocol_whitelist", "file"];

const joined = (words: readonly Word[]): string =>
  words.map((w, i) => w.text + (i < words.length - 1 && w.spaceAfter !== false ? " " : "")).join("").trim();

/** Groups spoken words into short captions. A caption ends at a pause, at the end of a sentence, or when it grows too long to read at a glance. */
export function captionLines(words: readonly Word[], total: number): Line[] {
  const groups: Word[][] = [];
  let current: Word[] = [];
  const close = () => { if (current.length > 0) groups.push(current); current = []; };
  for (const word of words) {
    const text = word.text.trim();
    if (!text || !Number.isFinite(word.start) || !Number.isFinite(word.end)) continue;
    const next = { ...word, text };
    const last = current.at(-1);
    if (last && (next.start - last.end > PAUSE || joined([...current, next]).length > MOST_CHARS || next.end - current[0]!.start > MOST_SECONDS)) close();
    current.push(next);
    if (ENDS_SENTENCE.test(text)) close();
  }
  close();
  const lines = groups.map((g) => ({ text: joined(g), start: Math.max(0, g[0]!.start), end: g.at(-1)!.end }));
  return lines
    .map((line, i) => {
      const next = lines[i + 1]?.start ?? total;
      const shown = Math.max(line.end, line.start + SHORTEST);
      const end = Math.min(next - shown < CLOSE_GAP ? next : shown, next, total);
      return { ...line, end };
    })
    .filter((line) => line.text && line.end - line.start > 0.05);
}

/** Reads the words fal's speech-to-text sent back. Spacing comes as its own pieces, so it tells where words join. */
export function wordsFromScribe(body: unknown): Word[] {
  const pieces = ((body as { words?: unknown } | null)?.words ?? []) as { text?: unknown; type?: unknown; start?: unknown; end?: unknown }[];
  if (!Array.isArray(pieces)) return [];
  const words: Word[] = [];
  for (const [i, piece] of pieces.entries()) {
    if (piece.type !== "word" || typeof piece.text !== "string" || typeof piece.start !== "number" || typeof piece.end !== "number") continue;
    words.push({ text: piece.text, start: piece.start, end: piece.end, spaceAfter: pieces[i + 1]?.type === "spacing" || pieces[i + 1] === undefined });
  }
  return words;
}

/** What ffmpeg says about a file. It always ends with an error when it has nothing to write, so the report is read from the error. */
async function report(video: string): Promise<string> {
  const { stderr } = await run("ffmpeg", ["-hide_banner", "-nostdin", ...ONLY_FILES, "-f", "mp4", "-i", video], { timeout: 20_000 }).catch((e: { stderr?: string }) => ({ stderr: e.stderr ?? "" }));
  return stderr;
}

/** The sound of a video as a small MP3, good enough for speech. Null when the video has no sound. */
export async function speechTrack(video: string): Promise<Buffer | null> {
  if (!/Stream #0:\d+.*?Audio:/.test(await report(video))) return null;
  const { stdout } = await run("ffmpeg", ["-v", "error", "-nostdin", ...ONLY_FILES, "-f", "mp4", "-i", video, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "32k", "-f", "mp3", "pipe:1"], { encoding: "buffer", timeout: 60_000, maxBuffer: 16 * 1024 * 1024 });
  return stdout;
}

/** The shorter side of the picture, in pixels. */
async function shortSide(video: string): Promise<number> {
  const size = /Stream #0:\d+.*?Video:.*?(\d{2,5})x(\d{2,5})/.exec(await report(video));
  if (!size) throw new BadOutput("The video could not be read.");
  return Math.min(Number(size[1]), Number(size[2]));
}

const at = (s: number) => s.toFixed(3);

async function burn(video: string, lines: readonly Line[]): Promise<Buffer> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "uci-captions-"));
  try {
    // Sized by the short side, so a turned phone video gets the same size of words either way.
    // On a tall video the words sit higher, clear of the buttons and text that Reels and Shorts lay over the bottom.
    const short = await shortSide(video);
    const inputs = [...ONLY_FILES, "-f", "mp4", "-i", video];
    const steps: string[] = [];
    for (const [i, line] of lines.entries()) {
      const png = path.join(dir, `line-${i}.png`);
      await writeFile(png, (await captionPlate(line.text, Math.round(short / 19), Math.round(short * 0.86))).png);
      inputs.push(...ONLY_FILES, "-f", "image2", "-pattern_type", "none", "-i", png);
      steps.push(`[${i === 0 ? "0:v" : `c${i}`}][${i + 1}:v]overlay=x=(W-w)/2:y='if(gt(H,W),H*0.76-h,H*0.9-h)':enable='between(t,${at(line.start)},${at(line.end)})'[c${i + 1}]`);
    }
    steps.push(`[c${lines.length}]format=yuv420p[v]`);
    const out = path.join(dir, "captioned.mp4");
    await run("ffmpeg", ["-v", "error", "-nostdin", "-y", ...inputs, "-filter_complex", steps.join(";"), "-map", "[v]", "-map", "0:a?", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-c:a", "aac", "-b:a", "160k", "-metadata", "comment=Captions made with AI in ToffeePix", "-movflags", "+faststart", out], { timeout: BURN_MS, maxBuffer: 4 * 1024 * 1024 });
    return await readFile(out);
  } catch (error) {
    if (error instanceof BadOutput) throw error;
    console.error("captions could not be added", error instanceof Error ? error.message.slice(0, 1500) : error);
    throw new BadOutput("The captions could not be added to the video.");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Writes the captions onto the video. One video at a time, shared with films, so the server keeps its memory. */
export const burnCaptions = (video: string, lines: readonly Line[]): Promise<Buffer> => oneAtATime(() => burn(video, lines));

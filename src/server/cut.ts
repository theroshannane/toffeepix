import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import type { Cut } from "@/lib/film";
import type { Aspect } from "@/lib/models";
import { BadOutput } from "./media";

const run = promisify(execFile);

export type { Cut };

export interface CutFile { path: string; mime: string }
export type CutFiles = Record<string, CutFile>;

export const cutSeconds = (cut: Cut): number => cut.clips.reduce((sum, c) => sum + c.seconds, 0);
export const cutAssetIds = (cut: Cut): string[] => [...new Set([...cut.clips.map((c) => c.assetId), ...cut.voice.map((v) => v.assetId), ...(cut.music ? [cut.music.assetId] : [])])];

const FRAME: Record<Aspect, [number, number]> = { "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [960, 960], "4:5": [864, 1080], "4:3": [1152, 864] };
const FPS = 24;
const FADE = 0.4;
const ONE_STEP_MS = 4 * 60_000;
const ONLY_FILES = ["-protocol_whitelist", "file"];
const reader = (mime: string): string[] => [...ONLY_FILES, "-f", mime === "video/mp4" ? "mp4" : "mp3"];

const ffmpeg = (args: string[]) => run("ffmpeg", ["-v", "error", "-nostdin", "-y", ...args], { timeout: ONE_STEP_MS, maxBuffer: 4 * 1024 * 1024 });

async function hasSound(file: CutFile): Promise<boolean> {
  // ffmpeg always ends with an error when it has nothing to write. What it prints about the file is what we want.
  const { stderr } = await run("ffmpeg", ["-hide_banner", "-nostdin", ...reader(file.mime), "-i", file.path], { timeout: 20_000 }).catch((e: { stderr?: string }) => ({ stderr: e.stderr ?? "" }));
  return /Stream #0:\d+.*?Audio:/.test(stderr);
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Lays words out in rows no longer than `most` letters, filling each row before starting the next. */
function fillRows(words: readonly string[], most: number): string[][] {
  let row: string[] = [];
  const rows = [row];
  let used = 0;
  for (const word of words) {
    const next = row.length ? used + 1 + word.length : word.length;
    if (row.length && next > most) {
      row = [word];
      rows.push(row);
      used = word.length;
    } else {
      row.push(word);
      used = next;
    }
  }
  return rows;
}

/**
 * Breaks a caption into the given number of lines of about the same length, so no short word is left alone
 * on the last line. Text written without spaces is returned as it is, for the text engine to wrap.
 */
export function evenLines(text: string, lines: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (lines < 2 || words.length < 2) return text;
  let low = Math.max(...words.map((w) => w.length));
  let high = words.join(" ").length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (fillRows(words, mid).length <= lines) high = mid;
    else low = mid + 1;
  }
  return fillRows(words, low).map((row) => row.join(" ")).join("\n");
}

const MOST_TRIES = 3;

/** White words on a dark rounded plate, just as big as the words need. Long captions are split into even lines. */
export async function captionPlate(text: string, size: number, wrap: number): Promise<{ png: Buffer; width: number; height: number }> {
  const draw = (t: string, width?: number) =>
    sharp({ text: { text: `<span foreground="#ffffff">${escape(t)}</span>`, font: `sans bold ${size}`, ...(width ? { width } : {}), align: "centre", rgba: true, dpi: 72 } })
      .png().toBuffer({ resolveWithObject: true });
  const clipped = text.slice(0, 220);
  const oneLine = await draw(clipped);
  let words = oneLine;
  if (oneLine.info.width > wrap) {
    // If a split line is still too wide the text engine wraps it again, so try one more line until it fits.
    for (let lines = Math.ceil(oneLine.info.width / wrap), tries = 0; tries < MOST_TRIES; lines++, tries++) {
      words = await draw(evenLines(clipped, lines), wrap);
      if (words.info.height <= oneLine.info.height * (lines + 0.5)) break;
    }
  }
  const [width, height] = [words.info.width + size * 1.4, words.info.height + size].map(Math.round) as [number, number];
  const plate = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${size * 0.5}" fill="#0b1220" fill-opacity="0.72"/></svg>`);
  const png = await sharp(plate).composite([{ input: words.data, left: Math.round((width - words.info.width) / 2), top: Math.round((height - words.info.height) / 2) }]).png().toBuffer();
  return { png, width, height };
}

/** A see-through picture with the words on a dark plate near the bottom. */
export async function captionPicture(text: string, [w, h]: [number, number]): Promise<Buffer> {
  const plate = await captionPlate(text, Math.round(Math.min(w, h) / 22), Math.round(w * 0.8));
  const top = Math.max(0, Math.round(h * 0.92) - plate.height);
  const left = Math.max(0, Math.round((w - plate.width) / 2));
  return sharp({ create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: plate.png, left, top }]).png().toBuffer();
}

interface Part { file: CutFile; seconds: number; caption: string; isFirst: boolean; isLast: boolean; keepSound: boolean; size: [number, number]; out: string; dir: string; index: number }

/** Brings one clip to the film's size, speed and length. A clip that is too short holds its last frame. */
async function preparePart({ file, seconds, caption, isFirst, isLast, keepSound, size, out, dir, index }: Part): Promise<void> {
  const [w, h] = size;
  const isStill = file.mime.startsWith("image/");
  const s = seconds.toFixed(3);
  const fill = (k: number) => `scale=${w * k}:${h * k}:force_original_aspect_ratio=increase,crop=${w * k}:${h * k}`;
  const picture = isStill
    ? `${fill(2)},zoompan=z='1+0.07*on/${Math.round(seconds * FPS)}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=${w}x${h}:fps=${FPS}`
    : `${fill(1)},fps=${FPS},tpad=stop_mode=clone:stop_duration=60`;
  const fades = [...(isFirst ? [`fade=in:st=0:d=${FADE}`] : []), ...(isLast ? [`fade=out:st=${Math.max(0, seconds - FADE).toFixed(3)}:d=${FADE}`] : [])];
  const useOwnSound = keepSound && !isStill && (await hasSound(file));
  const inputs = [...(isStill ? [...ONLY_FILES, "-f", "image2", "-pattern_type", "none", "-loop", "1", "-framerate", String(FPS), "-t", s, "-i", file.path] : [...reader(file.mime), "-i", file.path]), "-f", "lavfi", "-t", s, "-i", "anullsrc=r=44100:cl=stereo"];
  let chain = `[0:v]${picture},setsar=1,trim=duration=${s},setpts=PTS-STARTPTS[p]`;
  let last = "p";
  if (caption) {
    const png = path.join(dir, `words-${index}.png`);
    await writeFile(png, await captionPicture(caption, size));
    inputs.push(...ONLY_FILES, "-f", "image2", "-pattern_type", "none", "-i", png);
    chain += `;[p][2:v]overlay=0:0[q]`;
    last = "q";
  }
  chain += `;[${last}]${[...fades, "format=yuv420p"].join(",")}[v]`;
  chain += useOwnSound ? `;[0:a]aresample=44100,aformat=channel_layouts=stereo,apad,atrim=duration=${s},asetpts=PTS-STARTPTS[a]` : `;[1:a]anull[a]`;
  await ffmpeg([...inputs, "-filter_complex", chain, "-map", "[v]", "-map", "[a]", "-t", s, "-r", String(FPS), "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-c:a", "pcm_s16le", out]);
}

/** Lays the voice and music over the joined clips. */
export function soundMix(cut: Cut, total: number, base = "[0:a]", before = 1): string {
  const voices = cut.voice.map((v, i) => `[${i + before}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${Math.round(v.atSec * 1000)}:all=1[n${i}]`);
  const at = cut.voice.length + before;
  const music = cut.music ? [`[${at}:a]aresample=44100,aformat=channel_layouts=stereo,volume=${cut.music.volume.toFixed(2)},atrim=duration=${total.toFixed(3)},afade=t=out:st=${Math.max(0, total - 2).toFixed(3)}:d=2[m]`] : [];
  const labels = [base, ...cut.voice.map((_, i) => `[n${i}]`), ...(cut.music ? ["[m]"] : [])];
  return [...voices, ...music, `${labels.join("")}amix=inputs=${labels.length}:duration=first:normalize=0,alimiter=limit=0.95[a]`].join(";");
}

/** The music, repeated or trimmed to the film's length. Done on its own first: some ffmpeg versions lock up when they loop and mix at once. */
async function musicBed(file: CutFile, total: number, dir: string): Promise<string> {
  const out = path.join(dir, "music.wav");
  await ffmpeg(["-stream_loop", "-1", ...reader("audio/mpeg"), "-i", file.path, "-t", total.toFixed(3), "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", out]);
  return out;
}

async function render(cut: Cut, aspect: Aspect, files: CutFiles): Promise<Buffer> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "uci-cut-"));
  try {
    const size = FRAME[aspect];
    const total = cutSeconds(cut);
    const out = path.join(dir, "film.mp4");
    const sounds = [
      ...cut.voice.flatMap((v) => [...reader("audio/mpeg"), "-i", files[v.assetId]!.path]),
      ...(cut.music ? [...ONLY_FILES, "-f", "wav", "-i", await musicBed(files[cut.music.assetId]!, total, dir)] : []),
    ];
    const finish = ["-map", "0:v", "-map", "[a]", "-t", total.toFixed(3), "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-metadata", "comment=Made with AI in ToffeePix", "-movflags", "+faststart", out];
    if (cut.untouched) {
      const clip = files[cut.clips[0]!.assetId]!;
      const base = cut.keepSound && (await hasSound(clip)) ? "[0:a]" : "[1:a]";
      await ffmpeg([...reader(clip.mime), "-i", clip.path, "-f", "lavfi", "-t", total.toFixed(3), "-i", "anullsrc=r=44100:cl=stereo", ...sounds, "-filter_complex", soundMix(cut, total, base, 2), ...finish]);
      return await readFile(out);
    }
    const names = cut.clips.map((_, i) => `part-${i}.mkv`);
    for (const [index, clip] of cut.clips.entries()) {
      await preparePart({ file: files[clip.assetId]!, seconds: clip.seconds, caption: cut.captions ? clip.caption : "", isFirst: index === 0, isLast: index === cut.clips.length - 1, keepSound: cut.keepSound, size, out: path.join(dir, names[index]!), dir, index });
    }
    const list = path.join(dir, "list.txt");
    await writeFile(list, names.map((n) => `file '${n}'`).join("\n"));
    await ffmpeg([...ONLY_FILES, "-f", "concat", "-safe", "0", "-i", list, ...sounds, "-filter_complex", soundMix(cut, total), ...finish]);
    return await readFile(out);
  } catch (error) {
    console.error("film could not be cut", error instanceof Error ? error.message.slice(0, 1500) : error);
    throw new BadOutput("The film could not be put together.");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

let turn: Promise<unknown> = Promise.resolve();

/** Runs heavy video work one piece at a time, so a few films together cannot use up the server's memory. */
export function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  const mine = turn.then(work);
  turn = mine.catch(() => undefined);
  return mine;
}

/** Makes the finished film. */
export const renderCut = (cut: Cut, aspect: Aspect, files: CutFiles): Promise<Buffer> => oneAtATime(() => render(cut, aspect, files));

const clock = (sec: number): string => {
  const ms = Math.round(sec * 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(ms / 3_600_000))}:${two(Math.floor(ms / 60_000) % 60)}:${two(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, "0")}`;
};

/** Subtitles in the format YouTube and editing programs read. */
export function subtitles(cut: Pick<Cut, "clips">): string {
  let at = 0;
  const lines: string[] = [];
  for (const clip of cut.clips) {
    if (clip.caption) lines.push(`${lines.length + 1}\n${clock(at)} --> ${clock(at + clip.seconds)}\n${clip.caption}\n`);
    at += clip.seconds;
  }
  return lines.join("\n");
}

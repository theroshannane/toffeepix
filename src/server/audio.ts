import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { BadOutput, type Checked } from "./media";

const run = promisify(execFile);
const MIN_SECONDS = 0.3;
const MAX_SECONDS = 10 * 60;
const SILENT = 0.004;
const RATE = 4000;
const BARS = 72;

export interface CheckedAudio extends Checked { peaks: number[] }

/** Told by the file's first bytes, never by its name. */
function formatOf(bytes: Buffer): "wav" | "mp3" | null {
  if (bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WAVE") return "wav";
  if (bytes.subarray(0, 3).toString("latin1") === "ID3" || (bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0 && (bytes[1]! & 0x06) === 0x02)) return "mp3";
  return null;
}

export const isAudio = (bytes: Buffer): boolean => formatOf(bytes) !== null;

/** How loud each slice is, from 0 to 1, to draw as bars. */
function loudness(samples: Int16Array): { peaks: number[]; loudest: number } {
  const size = Math.max(1, Math.floor(samples.length / BARS));
  const tops = Array.from({ length: BARS }, (_, bar) => samples.subarray(bar * size, (bar + 1) * size).reduce((top, x) => Math.max(top, Math.abs(x)), 0) / 32768);
  const loudest = Math.max(...tops);
  return { peaks: tops.map((t) => Math.round((loudest > 0 ? t / loudest : 0) * 100) / 100), loudest };
}

/** Plays a sound through, refuses silence, and keeps it as an MP3. */
export async function checkAudio(bytes: Buffer, { madeHere }: { madeHere: boolean }): Promise<CheckedAudio> {
  const format = formatOf(bytes);
  if (!format) throw new BadOutput("Only MP3 and WAV sound files work here.");
  const dir = await mkdtemp(path.join(os.tmpdir(), "uci-audio-"));
  try {
    const [given, kept] = [path.join(dir, `in.${format}`), path.join(dir, "out.mp3")];
    await writeFile(given, bytes);
    const read = ["-v", "error", "-nostdin", "-protocol_whitelist", "file,pipe", "-f", format, "-i", given, "-map", "0:a:0", "-map_metadata", "-1"];
    let pcm: Buffer;
    try {
      ({ stdout: pcm } = await run("ffmpeg", [...read, "-t", String(MAX_SECONDS + 1), "-ac", "1", "-ar", String(RATE), "-f", "s16le", "pipe:1"], { encoding: "buffer", timeout: 60_000, maxBuffer: 16 * 1024 * 1024 }));
    } catch {
      throw new BadOutput("The sound could not be played.");
    }
    const samples = new Int16Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + (pcm.length & ~1)));
    const seconds = samples.length / RATE;
    if (seconds < MIN_SECONDS) throw new BadOutput("The sound is too short.");
    if (seconds > MAX_SECONDS) throw new BadOutput("The sound is over ten minutes long.");
    const { peaks, loudest } = loudness(samples);
    if (loudest < SILENT) throw new BadOutput("The sound came back silent.");
    await run("ffmpeg", [...read, "-c:a", "libmp3lame", "-b:a", "192k", "-ar", "44100", ...(madeHere ? ["-metadata", "comment=Made with AI in ToffeePix"] : []), kept], { timeout: 120_000 });
    return { mime: "audio/mpeg", ext: "mp3", width: null, height: null, durationMs: Math.round(seconds * 1000), bytes: await readFile(kept), poster: null, peaks };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** The same sound as a WAV, for editing programs. */
export async function toWav(file: string): Promise<Buffer> {
  const { stdout } = await run("ffmpeg", ["-v", "error", "-nostdin", "-protocol_whitelist", "file,pipe", "-f", "mp3", "-i", file, "-c:a", "pcm_s16le", "-f", "wav", "pipe:1"], { encoding: "buffer", timeout: 60_000, maxBuffer: 160 * 1024 * 1024 });
  return stdout;
}

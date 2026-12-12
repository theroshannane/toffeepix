import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { SIZES } from "@/lib/models";
import { env } from "../env";
import { sampleModel } from "../model-file";
import type { Provider, ProviderJob } from "./types";

const run = promisify(execFile);
const PALETTES = [["#1d4ed8", "#93c5fd"], ["#6d28d9", "#c4b5fd"], ["#0f766e", "#99f6e4"], ["#b45309", "#fde68a"], ["#be123c", "#fecdd3"]] as const;
const WAIT_MS = 1_500;

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word.slice(0, width));
  }
  return lines.slice(0, 5);
}

/** A labelled placeholder picture that shows the prompt, so nobody mistakes it for real output. */
export async function sampleImage(prompt: string, aspect: ProviderJob["aspect"], seed: string): Promise<Buffer> {
  const [w, h] = SIZES[aspect];
  const [dark, light] = PALETTES[[...seed].reduce((sum, c) => sum + c.charCodeAt(0), 0) % PALETTES.length]!;
  const size = Math.round(Math.min(w, h) / 22);
  const lines = wrap(prompt, 30).map((line, i) => `<text x="${w * 0.08}" y="${h * 0.6 + i * size * 1.35}" font-size="${size}" fill="#fff">${escape(line)}</text>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="DejaVu Sans, Helvetica, Arial, sans-serif"><defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="${dark}"/><stop offset="1" stop-color="${light}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="${w * 0.74}" cy="${h * 0.3}" r="${Math.min(w, h) * 0.17}" fill="#fff" opacity="0.5"/><text x="${w * 0.08}" y="${h * 0.12}" font-size="${size * 0.8}" font-weight="bold" fill="#fff">SAMPLE. NOT AI OUTPUT.</text>${lines}</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}

async function sampleVideo(job: ProviderJob): Promise<Buffer> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "uci-sample-"));
  try {
    const [still, clip] = [path.join(dir, "still.jpg"), path.join(dir, "clip.mp4")];
    await writeFile(still, await sampleImage(job.prompt, job.aspect, job.id));
    await run("ffmpeg", ["-v", "error", "-loop", "1", "-i", still, "-t", String(Math.max(1, job.durationSec)), "-vf", "scale=640:-2,format=yuv420p,fade=in:0:12", "-r", "24", "-c:v", "libx264", "-preset", "veryfast", "-movflags", "+faststart", clip], { timeout: 60_000 });
    return await readFile(clip);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** A few soft notes that could not be mistaken for a voice or a song. */
async function sampleAudio(job: ProviderJob): Promise<Buffer> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "uci-sample-"));
  try {
    const file = path.join(dir, "notes.mp3");
    const seconds = job.durationSec || Math.min(60, Math.max(2, Math.round(job.prompt.length / 15)));
    const pitch = { voice: 220, music: 330, sound: 440 }[job.sound?.use ?? "music"];
    await run("ffmpeg", ["-v", "error", "-nostdin", "-f", "lavfi", "-i", `aevalsrc='0.35*sin(2*PI*${pitch}*(1+floor(mod(t,2)*2)/4)*t)*exp(-3*mod(t,0.5))':d=${seconds}:s=44100`, "-c:a", "libmp3lame", "-b:a", "96k", file], { timeout: 60_000 });
    return await readFile(file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const sampleOf = async (job: ProviderJob): Promise<Buffer> => job.model.kind === "model" ? sampleModel() : job.model.kind === "audio" ? sampleAudio(job) : job.model.kind === "video" ? sampleVideo(job) : sampleImage(job.prompt, job.aspect, job.id);

/** Stands in for a real provider. A prompt with [fail] in it fails, to show that credits come back. */
export const sandbox: Provider = {
  id: "sandbox",
  isConfigured: () => env.sandbox,
  submit: async (job) => ({ state: "pending", requestId: `sample-${job.id}`, checkInMs: WAIT_MS }),
  poll: async (job) => job.prompt.includes("[fail]")
    ? { state: "failed", code: "MODEL_FAILED", message: "This sample was asked to fail." }
    : { state: "done", outputs: [{ bytes: await sampleOf(job) }] },
  cancel: async () => true,
};

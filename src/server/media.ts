import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { SIZES, type Aspect } from "@/lib/models";

const run = promisify(execFile);
/** Reads the file as MP4 and nothing else, so a crafted file cannot point ffmpeg at other files or addresses. */
const READ_MP4 = ["-protocol_whitelist", "file", "-f", "mp4"];

export interface Checked { mime: string; ext: string; width: number | null; height: number | null; durationMs: number | null; bytes: Buffer; poster: Buffer | null }

/** The file is not what was asked for: the person is not charged. */
export class BadOutput extends Error {}

const IMAGE_TYPES: Record<string, { mime: string; ext: string }> = {
  jpeg: { mime: "image/jpeg", ext: "jpg" }, png: { mime: "image/png", ext: "png" }, webp: { mime: "image/webp", ext: "webp" },
};
const MIN_SIDE = 200;
const BLANK_ENTROPY = 0.05;
const MAX_PIXELS = 60_000_000;
const ASPECT_TOLERANCE = 0.15;
const MIN_LENGTH_SHARE = 0.6;

const assertAspect = (width: number, height: number, aspect: Aspect) => {
  const [w, h] = SIZES[aspect];
  if (Math.abs(width / height / (w / h) - 1) > ASPECT_TOLERANCE) throw new BadOutput("The file came back in the wrong shape.");
};

/** Reads an image from its contents, never from its name or claimed type. */
export async function checkImage(bytes: Buffer, want?: { aspect: Aspect; anyShape?: boolean }): Promise<Checked> {
  let meta: sharp.Metadata;
  let entropy: number;
  try {
    const image = sharp(bytes, { limitInputPixels: MAX_PIXELS });
    meta = await image.metadata();
    entropy = (await image.stats()).entropy;
  } catch {
    throw new BadOutput("The image could not be read.");
  }
  const type = IMAGE_TYPES[meta.format ?? ""];
  if (!type || !meta.width || !meta.height) throw new BadOutput("Only JPEG, PNG and WebP images work here.");
  if (Math.min(meta.width, meta.height) < MIN_SIDE) throw new BadOutput("The image is too small.");
  if (want && entropy < BLANK_ENTROPY) throw new BadOutput("The image came back blank.");
  if (want && !want.anyShape) assertAspect(meta.width, meta.height, want.aspect);
  return { ...type, width: meta.width, height: meta.height, durationMs: null, bytes, poster: null };
}

/** Size and length from what ffmpeg prints about a file. */
export function readVideoInfo(text: string): { width: number; height: number; seconds: number } {
  const size = /Stream #0:\d+.*?Video:.*?\b(\d{2,5})x(\d{2,5})\b/.exec(text);
  const length = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(text);
  if (!size || !length) throw new Error("not a video");
  return { width: Number(size[1]), height: Number(size[2]), seconds: Number(length[1]) * 3600 + Number(length[2]) * 60 + Number(length[3]) };
}

/** Plays a video through and takes a still for its cover. */
export async function checkVideo(bytes: Buffer, want: { aspect: Aspect; durationSec: number; fromImage: boolean }): Promise<Checked> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "uci-video-"));
  try {
    const file = path.join(dir, "clip.mp4");
    const still = path.join(dir, "still.jpg");
    await writeFile(file, bytes);
    let seen: { width: number; height: number; seconds: number };
    try {
      // Plays the whole file, so a clip that breaks halfway is caught too.
      const { stderr } = await run("ffmpeg", ["-hide_banner", "-nostdin", "-xerror", ...READ_MP4, "-i", file, "-map", "0:v:0", "-f", "null", "-"], { timeout: 60_000, maxBuffer: 8 * 1024 * 1024 });
      seen = readVideoInfo(stderr);
      await run("ffmpeg", ["-v", "error", "-nostdin", "-ss", "0.6", ...READ_MP4, "-i", file, "-frames:v", "1", "-vf", "scale=800:-2", "-q:v", "4", still], { timeout: 30_000 });
    } catch {
      throw new BadOutput("The video could not be played.");
    }
    const { width, height, seconds } = seen;
    if (seconds < want.durationSec * MIN_LENGTH_SHARE) throw new BadOutput("The video came back too short.");
    // A video made from a picture keeps that picture's shape.
    if (!want.fromImage) assertAspect(width, height, want.aspect);
    return { mime: "video/mp4", ext: "mp4", width, height, durationMs: Math.round(seconds * 1000), bytes, poster: await readFile(still) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

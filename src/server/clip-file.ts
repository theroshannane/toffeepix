import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { BadOutput, readVideoInfo, type Checked } from "./media";

const run = promisify(execFile);
const LONGEST_SIDE = 1280;
const MAX_FPS = 30;
export const MAX_CLIP_SECONDS = 60;
const MAX_CLIP_MS = 120_000;

/** Told by the file's first bytes, never by its name. */
function formatOf(bytes: Buffer): "mov" | "matroska" | null {
  const brand = bytes.toString("latin1", 8, 12);
  if (bytes.toString("latin1", 4, 8) === "ftyp" && !/^(avi[fs]|hei[cfsx]|mif1|msf1|M4A )$/.test(brand)) return "mov";
  return bytes.length > 4 && bytes.readUInt32BE(0) === 0x1a45dfa3 ? "matroska" : null;
}

export const isClip = (bytes: Buffer): boolean => formatOf(bytes) !== null;

/**
 * Plays a clip someone brought and keeps it as a plain MP4: no hidden data, no links to other files,
 * a sensible size. Phones and screen recorders make many kinds of video, and the AI models only take this one.
 */
export async function checkClip(bytes: Buffer): Promise<Checked> {
  const format = formatOf(bytes);
  if (!format) throw new BadOutput("Only MP4, MOV and WebM videos work here.");
  const dir = await mkdtemp(path.join(os.tmpdir(), "uci-clip-"));
  try {
    const [given, kept, still] = [path.join(dir, "in"), path.join(dir, "out.mp4"), path.join(dir, "still.jpg")];
    await writeFile(given, bytes);
    const read = ["-protocol_whitelist", "file", "-f", format, "-i", given];
    const fit = `scale='if(gte(iw,ih),min(${LONGEST_SIDE},iw),-2)':'if(gte(iw,ih),-2,min(${LONGEST_SIDE},ih))',scale=trunc(iw/2)*2:trunc(ih/2)*2,fps='min(${MAX_FPS},source_fps)',format=yuv420p`;
    try {
      await run("ffmpeg", ["-v", "error", "-nostdin", "-y", ...read, "-t", String(MAX_CLIP_SECONDS + 1), "-map", "0:v:0", "-map", "0:a:0?", "-map_metadata", "-1", "-map_chapters", "-1", "-sn", "-dn", "-vf", fit, "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-threads", "2", "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-movflags", "+faststart", kept], { timeout: MAX_CLIP_MS, maxBuffer: 4 * 1024 * 1024 });
    } catch {
      throw new BadOutput("The video could not be played.");
    }
    const { stderr } = await run("ffmpeg", ["-hide_banner", "-nostdin", "-protocol_whitelist", "file", "-f", "mp4", "-i", kept]).catch((e: { stderr?: string }) => ({ stderr: e.stderr ?? "" }));
    let seen: ReturnType<typeof readVideoInfo>;
    try { seen = readVideoInfo(stderr); } catch { throw new BadOutput("The video could not be played."); }
    if (seen.seconds > MAX_CLIP_SECONDS + 0.5) throw new BadOutput(`Keep videos under ${MAX_CLIP_SECONDS} seconds.`);
    if (seen.seconds < 0.5) throw new BadOutput("The video is too short.");
    await run("ffmpeg", ["-v", "error", "-nostdin", "-y", "-ss", String(Math.min(0.6, seen.seconds / 3)), "-protocol_whitelist", "file", "-f", "mp4", "-i", kept, "-frames:v", "1", "-vf", "scale=800:-2", "-q:v", "4", still], { timeout: 30_000 });
    return { mime: "video/mp4", ext: "mp4", width: seen.width, height: seen.height, durationMs: Math.round(seen.seconds * 1000), bytes: await readFile(kept), poster: await readFile(still) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

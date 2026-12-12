import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import sharp from "sharp";
import { AppError } from "../errors";
import { filePath, putFile, THUMB_WIDTHS, thumbKey } from "../storage";

const EXTENSION: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "audio/mpeg": "mp3", "audio/wav": "wav", "model/gltf-binary": "glb" };
const BASE = { "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": "private, max-age=86400, immutable" };

const safeName = (title: string) => title.replace(/[^\p{L}\p{N} _-]+/gu, "").trim().slice(0, 60) || "file";

export function downloadName(title: string, mime: string): string {
  return `${safeName(title)}.${EXTENSION[mime] ?? "bin"}`;
}

/** Reads "bytes=a-b". Null when there is no usable range. */
export function parseRange(header: string | undefined, size: number): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!match || (match[1] === "" && match[2] === "")) return null;
  const start = match[1] === "" ? Math.max(0, size - Number(match[2])) : Number(match[1]);
  const end = match[1] === "" || match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  return start <= end && start < size ? { start, end } : null;
}

interface Serve { key: string; mime: string; range?: string; attachment?: string }

/** Sends a stored file, whole or the part a video player asked for. */
export async function serveFile({ key, mime, range, attachment }: Serve): Promise<Response> {
  const path = filePath(key);
  const info = await stat(path).catch(() => null);
  if (!info) throw new AppError("NOT_FOUND", "File not found");
  const part = parseRange(range, info.size);
  const headers: Record<string, string> = { ...BASE, "Content-Type": mime, "Accept-Ranges": "bytes", "Content-Length": String(part ? part.end - part.start + 1 : info.size) };
  if (part) headers["Content-Range"] = `bytes ${part.start}-${part.end}/${info.size}`;
  if (attachment) headers["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(attachment)}`;
  const stream = createReadStream(path, part ?? undefined);
  return new Response(Readable.toWeb(stream) as ReadableStream, { status: part ? 206 : 200, headers });
}

/** A small WebP of a stored picture, for galleries. Made once, then kept. */
export async function serveThumb(key: string, width: number): Promise<Response> {
  if (!THUMB_WIDTHS.includes(width)) throw new AppError("INVALID", "That size is not offered");
  const saved = thumbKey(key, width);
  let small: Uint8Array | null = await readFile(filePath(saved)).catch(() => null);
  if (!small) {
    small = await sharp(filePath(key)).resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer().catch(() => null);
    if (!small) throw new AppError("NOT_FOUND", "File not found");
    await putFile(saved, small);
  }
  return new Response(new Uint8Array(small), { headers: { ...BASE, "Content-Type": "image/webp" } });
}
